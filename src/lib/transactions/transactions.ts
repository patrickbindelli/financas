import { desc, eq, isNull, sql } from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { z } from "zod";

import { type DbError, dbError } from "@/db/errors";
import type { PartnerDb } from "@/db/partner";
import {
  categories,
  categorySpending,
  categoryUse,
  descriptionSuggestions,
  partners,
  periodTotals,
  reserves,
  transactions,
} from "@/db/schema";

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

const earner = alias(partners, "earner");
const spender = alias(partners, "spender");
const recorder = alias(partners, "recorder");

type ChipRow = { id: string; name: string; color: string; icon: string; archivedAt: string | null };

const toChip = <T extends { color: string; icon: string }>(row: ChipRow | null) =>
  row && {
    id: row.id,
    name: row.name,
    color: row.color as T["color"],
    icon: row.icon as T["icon"],
    archived: row.archivedAt !== null,
  };

/** Transactions with their Category, Reserve and Partners, ready for `toTransaction`. */
function selectTransactions(db: PartnerDb) {
  return db
    .select({
      id: transactions.id,
      kind: transactions.kind,
      amount: transactions.amount,
      date: transactions.date,
      period: transactions.period,
      description: transactions.description,
      plannedItemId: transactions.plannedItemId,
      category: {
        id: categories.id,
        name: categories.name,
        color: categories.color,
        icon: categories.icon,
        archivedAt: categories.archivedAt,
      },
      reserve: {
        id: reserves.id,
        name: reserves.name,
        color: reserves.color,
        icon: reserves.icon,
        archivedAt: reserves.archivedAt,
      },
      earner: { id: earner.userId, name: earner.displayName, avatarColor: earner.avatarColor },
      spender: { id: spender.userId, name: spender.displayName, avatarColor: spender.avatarColor },
      recorder: {
        id: recorder.userId,
        name: recorder.displayName,
        avatarColor: recorder.avatarColor,
      },
    })
    .from(transactions)
    .leftJoin(categories, eq(categories.id, transactions.categoryId))
    .leftJoin(reserves, eq(reserves.id, transactions.reserveId))
    .leftJoin(earner, eq(earner.userId, transactions.earnerId))
    .leftJoin(spender, eq(spender.userId, transactions.spenderId))
    .innerJoin(recorder, eq(recorder.userId, transactions.createdBy));
}

type Row = Awaited<ReturnType<typeof selectTransactions>>[number];

const toTransaction = (row: Row): Transaction => ({
  id: row.id,
  kind: row.kind,
  amount: row.amount,
  date: row.date,
  period: row.period,
  description: row.description,
  category: toChip<Category>(row.category),
  reserve: toChip<Reserve>(row.reserve),
  earner: row.earner,
  spender: row.spender,
  recorder: row.recorder,
  plannedItemId: row.plannedItemId,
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
      period: v.period ?? sql<string>`null`,
      description: v.description || null,
      categoryId: isExpense ? (v.categoryId ?? null) : null,
      earnerId: v.kind === "income" ? (v.earnerId ?? null) : null,
      reserveId: isMove ? (v.reserveId ?? null) : null,
      // Null on an Expense is the couple. Left out, the database applies the
      // default Spender on insert, and keeps the current one on update.
      ...(!isExpense
        ? { spenderId: null }
        : v.spenderId !== undefined && { spenderId: v.spenderId || null }),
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

function failure(error: DbError) {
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

/**
 * Runs one write in a savepoint and returns what the database stored, so a
 * refusal rolls back only this write. No row means the Transaction is gone:
 * the other Partner deleted it in the meantime.
 */
async function write<T>(
  db: PartnerDb,
  query: (tx: PartnerDb) => Promise<T[]>,
): Promise<{ ok: true; row: T } | Failure<TransactionField>> {
  try {
    const [row] = await db.transaction((tx) => query(tx as PartnerDb));
    if (!row) return fail(messages.transactionGone);
    return { ok: true, row };
  } catch (error) {
    return failure(dbError(error));
  }
}

export async function createTransaction(
  db: PartnerDb,
  values: TransactionInput,
): Promise<TransactionResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const saved = await write(db, (tx) =>
    tx
      .insert(transactions)
      .values({
        ...valid.row,
        plannedItemId: valid.plannedItemId ?? null,
        // The guard sets the Recorder to the acting Partner.
        createdBy: sql`public.acting_partner()`,
      })
      .returning({ id: transactions.id, period: transactions.period }),
  );
  if (!saved.ok) return saved;
  return { ok: true, ...saved.row };
}

/** Changes any field of a Transaction, whoever recorded it. Last save wins. */
export async function updateTransaction(
  db: PartnerDb,
  id: string,
  values: TransactionInput,
): Promise<TransactionResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const saved = await write(db, (tx) =>
    tx
      .update(transactions)
      .set(valid.row)
      .where(eq(transactions.id, id))
      .returning({ id: transactions.id, period: transactions.period }),
  );
  if (!saved.ok) return saved;
  return { ok: true, ...saved.row };
}

/** Removes a Transaction for good. */
export async function deleteTransaction(
  db: PartnerDb,
  id: string,
): Promise<{ ok: true } | Failure> {
  const deleted = await write(db, (tx) =>
    tx.delete(transactions).where(eq(transactions.id, id)).returning({ id: transactions.id }),
  );
  if (!deleted.ok) return deleted;
  return { ok: true };
}

export async function getTransaction(db: PartnerDb, id: string) {
  const [row] = await selectTransactions(db).where(eq(transactions.id, id));
  return row ? toTransaction(row) : null;
}

/** One Period's Transactions, newest first. */
export async function listPeriod(db: PartnerDb, period: Period): Promise<Transaction[]> {
  const rows = await selectTransactions(db)
    .where(eq(transactions.period, period))
    .orderBy(desc(transactions.date), desc(transactions.createdAt));
  return rows.map(toTransaction);
}

/** A Period's Income, Expenses (net of refunds), net Contributions and Leftover. */
export async function getTotals(db: PartnerDb, period: Period): Promise<Totals> {
  const [row] = await db
    .select({
      income: periodTotals.income,
      expenses: periodTotals.expenses,
      reserves: periodTotals.reserves,
      leftover: periodTotals.leftover,
    })
    .from(periodTotals)
    .where(eq(periodTotals.period, period));
  return row ?? { income: 0, expenses: 0, reserves: 0, leftover: 0 };
}

/** Active Categories for a new Expense: most Expenses first, then by name. */
export async function categoriesByUse(db: PartnerDb): Promise<Category[]> {
  const [active, use] = await Promise.all([
    db
      .select({
        id: categories.id,
        name: categories.name,
        kind: categories.kind,
        isCardBill: categories.isCardBill,
        color: categories.color,
        icon: categories.icon,
      })
      .from(categories)
      .where(isNull(categories.archivedAt)),
    db.select().from(categoryUse),
  ]);

  const uses = new Map(use.map((u) => [u.categoryId, u.uses]));
  return active
    .map((row) => ({
      ...row,
      archivedAt: null,
      color: row.color as Category["color"],
      icon: row.icon as Category["icon"],
    }))
    .sort(
      (a, b) =>
        (uses.get(b.id) ?? 0) - (uses.get(a.id) ?? 0) || a.name.localeCompare(b.name, "pt-BR"),
    );
}

/** Both Partners, by name: the Earners and Spenders to choose from. */
export async function listPartners(db: PartnerDb): Promise<Partner[]> {
  return db
    .select({ id: partners.userId, name: partners.displayName, avatarColor: partners.avatarColor })
    .from(partners)
    .orderBy(partners.displayName);
}

/** A Category as listed beside its spending. */
export type SpendingCategory = Pick<Category, "id" | "name" | "color" | "icon"> & {
  archived: boolean;
};

/** A Period's spending in each Category with Expenses, in no particular order. */
export async function getSpendingByCategory(
  db: PartnerDb,
  period: Period,
): Promise<{ category: SpendingCategory; amount: Centavos }[]> {
  const rows = await db
    .select({
      amount: categorySpending.amount,
      category: {
        id: categories.id,
        name: categories.name,
        color: categories.color,
        icon: categories.icon,
        archivedAt: categories.archivedAt,
      },
    })
    .from(categorySpending)
    .innerJoin(categories, eq(categories.id, categorySpending.categoryId))
    .where(eq(categorySpending.period, period));
  return rows.map(({ amount, category }) => ({ amount, category: toChip<Category>(category)! }));
}

/** Past Expense descriptions with the Category each was last used with, latest first. */
export async function listDescriptionSuggestions(
  db: PartnerDb,
): Promise<DescriptionSuggestion[]> {
  return db
    .select({
      description: descriptionSuggestions.description,
      categoryId: descriptionSuggestions.categoryId,
    })
    .from(descriptionSuggestions);
}
