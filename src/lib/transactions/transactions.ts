import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { Category } from "@/lib/categories/categories";
import {
  type CalendarDate,
  type Period,
  periodOf,
  shiftPeriod,
} from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type { Centavos } from "@/lib/money/money";
import { type Failure, firstIssue, pastDate, typedAmount } from "@/lib/validation";

export const TRANSACTION_KINDS = ["income", "expense"] as const;
export type TransactionKind = (typeof TRANSACTION_KINDS)[number];

export type Transaction = {
  id: string;
  kind: TransactionKind;
  /** Signed centavos: a refund is a negative Expense. */
  amount: Centavos;
  date: CalendarDate;
  period: Period;
  description: string | null;
  category: { id: string; name: string; archived: boolean } | null;
  earner: { id: string; name: string } | null;
};

/** What the form sends, as typed. */
export type TransactionInput = {
  kind: TransactionKind;
  /** Unsigned, as typed: `45,90`. */
  amount: string;
  /** "Estorno": stores an Expense as negative. Ignored for an Income. */
  refund?: boolean;
  date: string;
  /**
   * Moves the Transaction to a Period next to its date's. Empty follows the
   * date, also on an update that changes it.
   */
  period?: string;
  description?: string;
  categoryId?: string;
  earnerId?: string;
};

export type TransactionField = keyof TransactionInput;
/** On success, the id and the Period the database stored. */
export type TransactionResult =
  | { ok: true; id: string; period: Period }
  | Failure<TransactionField>;

export type Totals = { income: Centavos; expenses: Centavos; leftover: Centavos };

export type Earner = { id: string; name: string };

type Row = {
  id: string;
  kind: TransactionKind;
  amount: number;
  date: string;
  period: string;
  description: string | null;
  category: { id: string; name: string; archived_at: string | null } | null;
  earner: { user_id: string; display_name: string } | null;
};

const COLUMNS =
  "id, kind, amount, date, period, description, " +
  "category:categories(id, name, archived_at), " +
  "earner:partners!earner_id(user_id, display_name)";

const toTransaction = (row: Row): Transaction => ({
  id: row.id,
  kind: row.kind,
  amount: row.amount,
  date: row.date,
  period: row.period,
  description: row.description,
  category: row.category && {
    id: row.category.id,
    name: row.category.name,
    archived: row.category.archived_at !== null,
  },
  earner: row.earner && { id: row.earner.user_id, name: row.earner.display_name },
});

const emptyAsUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const input = z.object({
  kind: z.enum(TRANSACTION_KINDS),
  amount: typedAmount({ allowZero: false }),
  refund: z.boolean().optional(),
  date: pastDate,
  period: z.preprocess(
    emptyAsUndefined,
    z.string().regex(/^\d{4}-\d{2}-01$/, messages.periodTooFar).optional(),
  ),
  description: z.string().trim().max(200, messages.descriptionTooLong).optional(),
  categoryId: z.preprocess(emptyAsUndefined, z.string().optional()),
  earnerId: z.preprocess(emptyAsUndefined, z.string().optional()),
});

const fail = (error: string, field?: TransactionField): Failure<TransactionField> => ({
  ok: false,
  error,
  ...(field && { field }),
});

/** Checks the input and turns it into a row, or says what to fix. */
function toRow(values: TransactionInput) {
  const parsed = input.safeParse(values);
  if (!parsed.success) return firstIssue<TransactionField>(parsed.error);
  const v = parsed.data;

  if (v.kind === "expense" && !v.categoryId) return fail(messages.categoryRequired, "categoryId");
  if (v.kind === "income" && !v.earnerId) return fail(messages.earnerRequired, "earnerId");
  if (v.period && ![-1, 0, 1].some((by) => shiftPeriod(periodOf(v.date), by) === v.period)) {
    return fail(messages.periodTooFar, "period");
  }

  const isExpense = v.kind === "expense";
  return {
    ok: true as const,
    row: {
      kind: v.kind,
      amount: isExpense && v.refund ? -v.amount : v.amount,
      date: v.date,
      // Null lets the database follow the date.
      period: v.period ?? null,
      description: v.description || null,
      category_id: isExpense ? v.categoryId : null,
      earner_id: isExpense ? null : v.earnerId,
    },
  };
}

/** Database refusals a Partner can fix, by the name the database raises. */
const REFUSALS: Record<string, Failure<TransactionField>> = {
  transaction_future_date: fail(messages.futureDate, "date"),
  transaction_before_opening_balance: fail(messages.beforeOpeningBalance, "date"),
  opening_balance_missing: fail(messages.openingBalanceMissing),
  transaction_period_too_far: fail(messages.periodTooFar, "period"),
  transaction_period_before_opening_balance: fail(messages.periodBeforeOpeningBalance, "period"),
  category_archived: fail(messages.categoryArchived, "categoryId"),
};

function failure(error: { code?: string; message?: string }) {
  // No row matched: the other Partner deleted it in the meantime.
  if (error.code === "PGRST116") return fail(messages.transactionGone);
  const known = error.message ? REFUSALS[error.message] : undefined;
  if (known) return known;
  console.error("Transaction change refused by the database", error);
  return fail(messages.unexpected);
}

export async function createTransaction(
  db: SupabaseClient,
  values: TransactionInput,
): Promise<TransactionResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const { data, error } = await db
    .from("transactions")
    .insert(valid.row)
    .select("id, period")
    .single<{ id: string; period: Period }>();
  if (error) return failure(error);
  return { ok: true, id: data.id, period: data.period };
}

/** Changes any field of a Transaction, whoever recorded it. Last save wins. */
export async function updateTransaction(
  db: SupabaseClient,
  id: string,
  values: TransactionInput,
): Promise<TransactionResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const { data, error } = await db
    .from("transactions")
    .update(valid.row)
    .eq("id", id)
    .select("id, period")
    .single<{ id: string; period: Period }>();
  if (error) return failure(error);
  return { ok: true, id: data.id, period: data.period };
}

/** Removes a Transaction for good. */
export async function deleteTransaction(
  db: SupabaseClient,
  id: string,
): Promise<{ ok: true } | Failure> {
  const { error } = await db.from("transactions").delete().eq("id", id).select("id").single();
  if (error) return failure(error);
  return { ok: true };
}

export async function getTransaction(db: SupabaseClient, id: string) {
  const { data, error } = await db
    .from("transactions")
    .select(COLUMNS)
    .eq("id", id)
    .maybeSingle<Row>();
  if (error) throw error;
  return data && toTransaction(data);
}

/** One Period's Transactions, newest first. */
export async function listPeriod(db: SupabaseClient, period: Period): Promise<Transaction[]> {
  const { data, error } = await db
    .from("transactions")
    .select(COLUMNS)
    .eq("period", period)
    .order("date", { ascending: false })
    .order("created_at", { ascending: false })
    .returns<Row[]>();
  if (error) throw error;
  return data.map(toTransaction);
}

/** A Period's Income, Expenses (net of refunds) and Leftover. */
export async function getTotals(db: SupabaseClient, period: Period): Promise<Totals> {
  const { data, error } = await db
    .from("period_totals")
    .select("income, expenses, leftover")
    .eq("period", period)
    .maybeSingle<Totals>();
  if (error) throw error;
  return data ?? { income: 0, expenses: 0, leftover: 0 };
}

/** Active Categories for a new Expense: most Expenses first, then by name. */
export async function categoriesByUse(db: SupabaseClient): Promise<Category[]> {
  const [categories, use] = await Promise.all([
    db
      .from("categories")
      .select("id, name, kind, is_card_bill")
      .is("archived_at", null)
      .returns<{ id: string; name: string; kind: Category["kind"]; is_card_bill: boolean }[]>(),
    db.from("category_use").select("category_id, uses").returns<{ category_id: string; uses: number }[]>(),
  ]);
  if (categories.error) throw categories.error;
  if (use.error) throw use.error;

  const uses = new Map(use.data.map((u) => [u.category_id, u.uses]));
  return categories.data
    .map((row) => ({
      id: row.id,
      name: row.name,
      kind: row.kind,
      isCardBill: row.is_card_bill,
      archivedAt: null,
    }))
    .sort(
      (a, b) =>
        (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name, "pt-BR"),
    );
}

/** Both Partners, who can be an Income's Earner. */
export async function listEarners(db: SupabaseClient): Promise<Earner[]> {
  const { data, error } = await db
    .from("partners")
    .select("user_id, display_name")
    .order("display_name")
    .returns<{ user_id: string; display_name: string }[]>();
  if (error) throw error;
  return data.map((p) => ({ id: p.user_id, name: p.display_name }));
}
