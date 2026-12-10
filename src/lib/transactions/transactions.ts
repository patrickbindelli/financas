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
import type { Reserve } from "@/lib/reserves/reserves";
import type { Centavos } from "@/lib/money/money";
import { type Failure, firstIssue, pastDate, typedAmount } from "@/lib/validation";

import type { DescriptionSuggestion } from "./display";

export const TRANSACTION_KINDS = ["income", "expense", "contribution", "withdrawal"] as const;
export type TransactionKind = (typeof TRANSACTION_KINDS)[number];

export const AVATAR_COLORS = ["teal", "amber"] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];

/** One of the two Partners, with the avatar colour they always appear in. */
export type Partner = { id: string; name: string; avatarColor: AvatarColor };

export type Transaction = {
  id: string;
  kind: TransactionKind;
  /** Signed centavos: a refund is a negative Expense. */
  amount: Centavos;
  date: CalendarDate;
  period: Period;
  description: string | null;
  category: Pick<Category, "id" | "name" | "color" | "icon"> & { archived: boolean } | null;
  /** The Reserve of a Contribution or Withdrawal; null for any other kind. */
  reserve: TransactionReserve | null;
  earner: Partner | null;
  /** Read it through `spenderOf`: null on an Expense means the couple. */
  spender: Partner | null;
  /** The Recorder: who recorded it in the app. */
  recorder: Partner;
  /** The Planned item it fulfils, if any. */
  plannedItemId: string | null;
};

/** A Reserve as shown beside a Contribution or Withdrawal. */
export type TransactionReserve = Pick<Reserve, "id" | "name" | "color" | "icon"> & {
  archived: boolean;
};

/** Whom an Expense is attributed to: a Partner or the couple ("Casal"). */
export type Spender = Partner | "couple";

/** What the form sends, as typed. */
export type TransactionInput = {
  kind: TransactionKind;
  /** Unsigned, as typed: `45,90`. */
  amount: string;
  /** "Estorno": stores an Expense as negative. Ignored for any other kind. */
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
  /** The Reserve of a Contribution or Withdrawal. Ignored for any other kind. */
  reserveId?: string;
  /**
   * An Expense's Spender: a Partner's id, or empty for the couple. Left out,
   * a new Expense gets the default Spender. Ignored for any other kind.
   */
  spenderId?: string;
  /**
   * The Planned item this Transaction fulfils, linked as it is recorded
   * ("Registrar"). Only `createTransaction` reads it.
   */
  plannedItemId?: string;
};

export type TransactionField = keyof TransactionInput;
/** On success, the id and the Period the database stored. */
export type TransactionResult =
  | { ok: true; id: string; period: Period }
  | Failure<TransactionField>;

/** `reserves` is the Period's net Contributions: Contributions less Withdrawals. */
export type Totals = {
  income: Centavos;
  expenses: Centavos;
  reserves: Centavos;
  leftover: Centavos;
};

type PartnerRow = { user_id: string; display_name: string; avatar_color: AvatarColor };

type Row = {
  id: string;
  kind: TransactionKind;
  amount: number;
  date: string;
  period: string;
  description: string | null;
  category: {
    id: string;
    name: string;
    archived_at: string | null;
    color: Category["color"];
    icon: Category["icon"];
  } | null;
  reserve: {
    id: string;
    name: string;
    archived_at: string | null;
    color: Reserve["color"];
    icon: Reserve["icon"];
  } | null;
  earner: PartnerRow | null;
  spender: PartnerRow | null;
  recorder: PartnerRow;
  planned_item_id: string | null;
};

const PARTNER_COLUMNS = "user_id, display_name, avatar_color";
const COLUMNS =
  "id, kind, amount, date, period, description, planned_item_id, " +
  "category:categories(id, name, archived_at, color, icon), " +
  "reserve:reserves(id, name, archived_at, color, icon), " +
  `earner:partners!earner_id(${PARTNER_COLUMNS}), ` +
  `spender:partners!spender_id(${PARTNER_COLUMNS}), ` +
  `recorder:partners!created_by(${PARTNER_COLUMNS})`;

const toPartner = (row: PartnerRow): Partner => ({
  id: row.user_id,
  name: row.display_name,
  avatarColor: row.avatar_color,
});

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
    color: row.category.color,
    icon: row.category.icon,
    archived: row.category.archived_at !== null,
  },
  reserve: row.reserve && {
    id: row.reserve.id,
    name: row.reserve.name,
    color: row.reserve.color,
    icon: row.reserve.icon,
    archived: row.reserve.archived_at !== null,
  },
  earner: row.earner && toPartner(row.earner),
  spender: row.spender && toPartner(row.spender),
  recorder: toPartner(row.recorder),
  plannedItemId: row.planned_item_id,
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
  reserveId: z.preprocess(emptyAsUndefined, z.string().optional()),
  // Not emptied: "" is the couple, and leaving it out asks for the default.
  spenderId: z.string().optional(),
  plannedItemId: z.preprocess(emptyAsUndefined, z.string().optional()),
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
  const isMove = v.kind === "contribution" || v.kind === "withdrawal";
  if (isMove && !v.reserveId) return fail(messages.reserveRequired, "reserveId");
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
      earner_id: v.kind === "income" ? v.earnerId : null,
      reserve_id: isMove ? v.reserveId : null,
      // Null on an Expense is the couple. Left out, the database applies the
      // default Spender on insert, and keeps the current one on update.
      ...(!isExpense
        ? { spender_id: null }
        : v.spenderId !== undefined && { spender_id: v.spenderId || null }),
    },
    plannedItemId: v.plannedItemId,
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
  reserve_archived: fail(messages.reserveArchived, "reserveId"),
  reserve_negative_balance: fail(messages.reserveNegativeBalance, "amount"),
  // Recording a Planned item ("Registrar") whose link no longer holds. The
  // field tells the form to drop the link, so the next save records the
  // Transaction on its own.
  plan_link_mismatch: fail(messages.planLinkMismatchOnRecord, "plannedItemId"),
  plan_link_taken: fail(messages.planItemTakenOnRecord, "plannedItemId"),
  plan_period_closed: fail(messages.planPeriodClosedOnRecord, "plannedItemId"),
};

function failure(error: { code?: string; message?: string }) {
  // No row matched: the other Partner deleted it in the meantime.
  if (error.code === "PGRST116") return fail(messages.transactionGone);
  // Two Partners' writes waited on each other and the database cancelled this
  // one. Nothing was saved, and trying again works.
  if (error.code === "40P01" || error.code === "40001") return fail(messages.concurrentChange);
  // The Planned item was fulfilled by another Transaction meanwhile, or deleted.
  if (error.code === "23505" && error.message?.includes("transactions_planned_item_id_key")) {
    return fail(messages.planItemTakenOnRecord, "plannedItemId");
  }
  if (error.code === "23503" && error.message?.includes("transactions_planned_item_id_fkey")) {
    return fail(messages.planItemGoneOnRecord, "plannedItemId");
  }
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
    .insert({ ...valid.row, planned_item_id: valid.plannedItemId ?? null })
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

/** A Period's Income, Expenses (net of refunds), net Contributions and Leftover. */
export async function getTotals(db: SupabaseClient, period: Period): Promise<Totals> {
  const { data, error } = await db
    .from("period_totals")
    .select("income, expenses, reserves, leftover")
    .eq("period", period)
    .maybeSingle<Totals>();
  if (error) throw error;
  return data ?? { income: 0, expenses: 0, reserves: 0, leftover: 0 };
}

/** Active Categories for a new Expense: most Expenses first, then by name. */
export async function categoriesByUse(db: SupabaseClient): Promise<Category[]> {
  const [categories, use] = await Promise.all([
    db
      .from("categories")
      .select("id, name, kind, is_card_bill, color, icon")
      .is("archived_at", null)
      .returns<
        {
          id: string;
          name: string;
          kind: Category["kind"];
          is_card_bill: boolean;
          color: Category["color"];
          icon: Category["icon"];
        }[]
      >(),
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
      color: row.color,
      icon: row.icon,
    }))
    .sort(
      (a, b) =>
        (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name, "pt-BR"),
    );
}

/** Both Partners, by name: the Earners and Spenders to choose from. */
export async function listPartners(db: SupabaseClient): Promise<Partner[]> {
  const { data, error } = await db
    .from("partners")
    .select(PARTNER_COLUMNS)
    .order("display_name")
    .returns<PartnerRow[]>();
  if (error) throw error;
  return data.map(toPartner);
}

/** A Category as listed beside its spending. */
export type SpendingCategory = Pick<Category, "id" | "name" | "color" | "icon"> & {
  archived: boolean;
};

/** A Period's spending in each Category with Expenses, in no particular order. */
export async function getSpendingByCategory(
  db: SupabaseClient,
  period: Period,
): Promise<{ category: SpendingCategory; amount: Centavos }[]> {
  const { data, error } = await db
    .from("category_spending")
    .select("amount, category:categories(id, name, color, icon, archived_at)")
    .eq("period", period)
    .returns<
      {
        amount: number;
        category: {
          id: string;
          name: string;
          color: Category["color"];
          icon: Category["icon"];
          archived_at: string | null;
        };
      }[]
    >();
  if (error) throw error;
  return data.map(({ amount, category }) => ({
    amount,
    category: {
      id: category.id,
      name: category.name,
      color: category.color,
      icon: category.icon,
      archived: category.archived_at !== null,
    },
  }));
}

/** Past Expense descriptions with the Category each was last used with, latest first. */
export async function listDescriptionSuggestions(
  db: SupabaseClient,
): Promise<DescriptionSuggestion[]> {
  const { data, error } = await db
    .from("description_suggestions")
    .select("description, category_id")
    .returns<{ description: string; category_id: string }[]>();
  if (error) throw error;
  return data.map((row) => ({ description: row.description, categoryId: row.category_id }));
}
