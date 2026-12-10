import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { type DbError, dbError } from "@/db/errors";
import type { PartnerDb } from "@/db/partner";
import { budgets, categories, partners, plannedItems, reserves, transactions } from "@/db/schema";

import type { Category } from "@/lib/categories/categories";
import {
  type CalendarDate,
  nextPeriodDate,
  type Period,
  periodOf,
  shiftPeriod,
  today,
} from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type { Centavos } from "@/lib/money/money";
import type { Reserve } from "@/lib/reserves/reserves";
import {
  createTransaction,
  listPeriod,
  type Partner,
  type Transaction,
  type TransactionKind,
} from "@/lib/transactions/transactions";
import { calendarDate, type Failure, firstIssue, typedAmount } from "@/lib/validation";

// The Plan: Planned incomes, Planned bills and Planned contributions for a
// Period, and the Transactions that fulfil them. See
// openspec/specs/plan/spec.md.

export type PlannedItemKind = "income" | "bill" | "contribution";

export const PLANNED_ITEM_KINDS: readonly PlannedItemKind[] = ["income", "bill", "contribution"];

/** The Transaction fulfilling a Planned item, with its own amount. */
export type PlanLink = { transactionId: string; amount: Centavos };

export type PlannedItem = {
  id: string;
  kind: PlannedItemKind;
  /** Null on a Planned contribution, which is shown under its Reserve's name. */
  name: string | null;
  /** Positive, whatever the kind. */
  amount: Centavos;
  period: Period;
  /** The Due date of a bill, or the Expected date of an income or contribution. */
  date: CalendarDate;
  earnerId: string | null;
  categoryId: string | null;
  reserveId: string | null;
  copiedFrom: string | null;
  /** Null while the item is pending. */
  link: PlanLink | null;
};

/**
 * A Budget: the amount a Plan sets for one Variable Category's day-to-day
 * spending. Not a Planned item: it is never pending, fulfilled or Late.
 */
export type Budget = {
  id: string;
  period: Period;
  categoryId: string;
  /** Positive. */
  amount: Centavos;
  copiedFrom: string | null;
  /**
   * The signed sum of the Expenses in its Category that count toward its
   * Period and fulfil no Planned bill. A refund lowers it.
   */
  spent: Centavos;
};

type BudgetAmounts = Pick<Budget, "amount" | "spent">;

/** What a Budget has left to spend: never below zero. */
export function budgetLeft(budget: BudgetAmounts): Centavos {
  return Math.max(budget.amount - budget.spent, 0);
}

/**
 * The Leftover a Period is heading for: what it has now, plus the incomes still
 * to come, minus the bills and contributions still to go out, minus what the
 * Budgets have left. A fulfilled item counts only through its Transaction, which
 * the Leftover already holds.
 */
export function projectedLeftover(
  leftover: Centavos,
  items: readonly Pick<PlannedItem, "kind" | "amount" | "link">[],
  budgets: readonly BudgetAmounts[] = [],
): Centavos {
  return projectedParts(leftover, items, budgets).projected;
}

/**
 * The Projected leftover as the sum the Plan page shows: the Leftover so far,
 * plus the incomes still to come, minus the bills still to pay, minus the
 * contributions still to make, minus what the Budgets have left ("A gastar").
 */
export function projectedParts(
  leftover: Centavos,
  items: readonly Pick<PlannedItem, "kind" | "amount" | "link">[],
  budgets: readonly BudgetAmounts[] = [],
) {
  const summary = planSummary(items);
  const toCome = summary.income.pending;
  const toPay = summary.bill.pending;
  const toSetAside = summary.contribution.pending;
  const toSpend = budgets.reduce((sum, budget) => sum + budgetLeft(budget), 0);
  return {
    soFar: leftover,
    toCome,
    toPay,
    toSetAside,
    toSpend,
    projected: leftover + toCome - toPay - toSetAside - toSpend,
  };
}

/**
 * How far a fulfilled item's Transaction moved from the plan, signed by its
 * effect on the Leftover: more income is positive, a bill or contribution
 * above plan is negative. Null while the item is pending.
 */
export function difference(item: Pick<PlannedItem, "kind" | "amount" | "link">): Centavos | null {
  if (!item.link) return null;
  return item.kind === "income" ? item.link.amount - item.amount : item.amount - item.link.amount;
}

/** A Budget's Difference: what it left unspent, negative when overspent. */
export function budgetDifference(budget: BudgetAmounts): Centavos {
  return budget.amount - budget.spent;
}

export type DifferenceTone = "done" | "late" | "neutral";

/**
 * The colour a Difference is shown in: green when it helps the Leftover, red
 * when it hurts. A contribution's has none: money set aside isn't lost.
 */
export function differenceTone(kind: PlannedItemKind | "budget", value: Centavos): DifferenceTone {
  if (kind === "contribution" || value === 0) return "neutral";
  return value > 0 ? "done" : "late";
}

/**
 * Per kind: the planned total, the planned total of the fulfilled items
 * against what their Transactions came to, the sum of their Differences, and
 * the planned total still pending (for a past Period: never fulfilled).
 */
export type PlanTotals = {
  planned: Centavos;
  fulfilledPlanned: Centavos;
  actual: Centavos;
  difference: Centavos;
  pending: Centavos;
};

/** A Plan's Budgets: planned, spent, left to spend, and the Difference. */
export type BudgetTotals = {
  planned: Centavos;
  spent: Centavos;
  /** The sum of what each Budget has left, never below zero per Budget. */
  left: Centavos;
  difference: Centavos;
};

export type PlanSummary = Record<PlannedItemKind, PlanTotals> & { budgets: BudgetTotals };

const noTotals = (): PlanTotals => ({
  planned: 0,
  fulfilledPlanned: 0,
  actual: 0,
  difference: 0,
  pending: 0,
});

/**
 * A Plan's totals per kind and for its Budgets. The group headers, the
 * summary and the past-Period comparison all read from here.
 */
export function planSummary(
  items: readonly Pick<PlannedItem, "kind" | "amount" | "link">[],
  budgets: readonly BudgetAmounts[] = [],
): PlanSummary {
  const summary: PlanSummary = {
    income: noTotals(),
    bill: noTotals(),
    contribution: noTotals(),
    budgets: { planned: 0, spent: 0, left: 0, difference: 0 },
  };
  for (const item of items) {
    const totals = summary[item.kind];
    totals.planned += item.amount;
    if (item.link) {
      totals.fulfilledPlanned += item.amount;
      totals.actual += item.link.amount;
      totals.difference += difference(item) ?? 0;
    } else {
      totals.pending += item.amount;
    }
  }
  for (const budget of budgets) {
    summary.budgets.planned += budget.amount;
    summary.budgets.spent += budget.spent;
    summary.budgets.left += budgetLeft(budget);
    summary.budgets.difference += budgetDifference(budget);
  }
  return summary;
}

export type ItemState = "pending" | "late" | "fulfilled";

/**
 * Whether an item is fulfilled, still pending, or late: a pending bill past
 * its Due date ("atrasada") or a pending income past its Expected date ("não
 * recebida"). A Planned contribution is never late.
 */
export function itemState(
  item: Pick<PlannedItem, "kind" | "date" | "link">,
  today: CalendarDate,
): ItemState {
  if (item.link) return "fulfilled";
  if (item.kind !== "contribution" && item.date < today) return "late";
  return "pending";
}

/** Whether a Transaction could fulfil an item, as the database checks it. */
export function qualifiesFor(
  item: Pick<PlannedItem, "kind" | "period" | "reserveId">,
  transaction: Pick<Transaction, "kind" | "amount" | "period" | "reserve">,
): boolean {
  if (transaction.period !== item.period) return false;
  switch (item.kind) {
    case "income":
      return transaction.kind === "income";
    case "bill":
      return transaction.kind === "expense" && transaction.amount > 0;
    case "contribution":
      return transaction.kind === "contribution" && transaction.reserve?.id === item.reserveId;
  }
}

/** Whether a Period's Plan can change: the Current Period's and the next one's. */
export function isEditable(period: Period, current: Period): boolean {
  return period === current || period === shiftPeriod(current, 1);
}

// Reading -----------------------------------------------------------------------

type Chip<T extends Pick<Category, "id" | "name" | "color" | "icon">> = Pick<
  T,
  "id" | "name" | "color" | "icon"
> & { archived: boolean };

/** A Planned item with what the Plan page shows beside it. */
export type PlanEntry = PlannedItem & {
  earner: Partner | null;
  category: Chip<Category> | null;
  reserve: Chip<Reserve> | null;
};

type ChipRow = { id: string; name: string; color: string; icon: string; archivedAt: string | null };

const toChip = <T extends { color: string; icon: string }>(row: ChipRow | null) =>
  row && {
    id: row.id,
    name: row.name,
    color: row.color as T["color"],
    icon: row.icon as T["icon"],
    archived: row.archivedAt !== null,
  };

/** Planned items with their link and what the Plan page shows beside them. */
function selectPlan(db: PartnerDb) {
  return db
    .select({
      id: plannedItems.id,
      kind: plannedItems.kind,
      name: plannedItems.name,
      amount: plannedItems.amount,
      period: plannedItems.period,
      date: plannedItems.date,
      earnerId: plannedItems.earnerId,
      categoryId: plannedItems.categoryId,
      reserveId: plannedItems.reserveId,
      copiedFrom: plannedItems.copiedFrom,
      earner: { id: partners.userId, name: partners.displayName, avatarColor: partners.avatarColor },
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
      // One-to-one through the unique `transactions.planned_item_id`.
      link: { transactionId: transactions.id, amount: transactions.amount },
    })
    .from(plannedItems)
    .leftJoin(partners, eq(partners.userId, plannedItems.earnerId))
    .leftJoin(categories, eq(categories.id, plannedItems.categoryId))
    .leftJoin(reserves, eq(reserves.id, plannedItems.reserveId))
    .leftJoin(transactions, eq(transactions.plannedItemId, plannedItems.id));
}

type Row = Awaited<ReturnType<typeof selectPlan>>[number];

const toEntry = (row: Row): PlanEntry => ({
  ...row,
  category: toChip<Category>(row.category),
  reserve: toChip<Reserve>(row.reserve),
});

/** A name to show for an item: a contribution goes by its Reserve's. */
export function itemName(entry: Pick<PlanEntry, "name" | "reserve">): string {
  return entry.name ?? entry.reserve?.name ?? "";
}

/**
 * A Period's Planned items, each with its link, sorted by date, then name. A
 * contribution has no name of its own, so it comes first among its date's.
 */
export async function listPlan(db: PartnerDb, period: Period): Promise<PlanEntry[]> {
  const rows = await selectPlan(db)
    .where(eq(plannedItems.period, period))
    .orderBy(
      asc(plannedItems.date),
      sql`${plannedItems.name} asc nulls first`,
      asc(plannedItems.createdAt),
    );
  return rows.map(toEntry);
}

/** One Planned item, or null. */
export async function getPlannedItem(db: PartnerDb, id: string): Promise<PlanEntry | null> {
  const [row] = await selectPlan(db).where(eq(plannedItems.id, id));
  return row ? toEntry(row) : null;
}

/**
 * The Transactions that could fulfil a pending item: its Period's, of its kind,
 * not linked to another item, and for a contribution to its Reserve. Newest
 * first.
 */
export async function linkCandidates(
  db: PartnerDb,
  item: Pick<PlannedItem, "kind" | "period" | "reserveId">,
): Promise<Transaction[]> {
  const transactions = await listPeriod(db, item.period);
  return transactions.filter((t) => t.plannedItemId === null && qualifiesFor(item, t));
}

/** A Budget with its Category chip, and whether that Category is still Variable. */
export type BudgetEntry = Budget & { category: Chip<Category> & { variable: boolean } };

/** Budgets with what each has spent and its Category chip. */
function selectBudgets(db: PartnerDb, period: Period) {
  // Signed amounts (ADR 0004): a refund is a negative Expense. An Expense
  // fulfilling a Planned bill counts toward that bill instead.
  const spent = db
    .select({
      categoryId: transactions.categoryId,
      spent: sql<number>`sum(${transactions.amount})`.mapWith(Number).as("spent"),
    })
    .from(transactions)
    .where(
      and(
        eq(transactions.kind, "expense"),
        eq(transactions.period, period),
        isNull(transactions.plannedItemId),
      ),
    )
    .groupBy(transactions.categoryId)
    .as("spent");
  return db
    .select({
      id: budgets.id,
      period: budgets.period,
      categoryId: budgets.categoryId,
      amount: budgets.amount,
      copiedFrom: budgets.copiedFrom,
      spent: sql<number>`coalesce(${spent.spent}, 0)`.mapWith(Number),
      category: {
        id: categories.id,
        name: categories.name,
        color: categories.color,
        icon: categories.icon,
        archivedAt: categories.archivedAt,
        kind: categories.kind,
      },
    })
    .from(budgets)
    .innerJoin(categories, eq(categories.id, budgets.categoryId))
    .leftJoin(spent, eq(spent.categoryId, budgets.categoryId))
    .where(eq(budgets.period, period));
}

/** A Period's Budgets, each with what it has spent, sorted by Category name. */
export async function listBudgets(db: PartnerDb, period: Period): Promise<BudgetEntry[]> {
  const rows = await selectBudgets(db, period).orderBy(asc(categories.name));
  return rows.map(({ category, ...row }) => ({
    ...row,
    category: { ...toChip<Category>(category)!, variable: category.kind === "variable" },
  }));
}

// Writing -----------------------------------------------------------------------

const fail = <F extends string>(error: string, field?: F): Failure<F> => ({
  ok: false,
  error,
  ...(field && { field }),
});

/** What the item dialog sends, as typed. */
export type PlannedItemInput = {
  kind: PlannedItemKind;
  /** Required for an income and a bill; ignored for a contribution. */
  name?: string;
  /** Unsigned, as typed: `2.500,00`. */
  amount: string;
  /** `aaaa-mm-dd`: the Due date or Expected date. */
  date: string;
  earnerId?: string;
  categoryId?: string;
  reserveId?: string;
};
export type PlannedItemField = keyof PlannedItemInput;
export type PlannedItemResult = { ok: true; id: string } | Failure<PlannedItemField>;

const emptyAsUndefined = (value: unknown) =>
  typeof value === "string" && value.trim() === "" ? undefined : value;

const itemInput = z.object({
  kind: z.enum(PLANNED_ITEM_KINDS as [PlannedItemKind, ...PlannedItemKind[]], messages.planKindRequired),
  name: z.preprocess(
    emptyAsUndefined,
    z.string(messages.planItemNameRequired).trim().max(60, messages.planItemNameTooLong).optional(),
  ),
  amount: typedAmount({ allowZero: false }),
  date: calendarDate,
  earnerId: z.preprocess(emptyAsUndefined, z.string(messages.earnerRequired).optional()),
  categoryId: z.preprocess(emptyAsUndefined, z.string(messages.categoryRequired).optional()),
  reserveId: z.preprocess(emptyAsUndefined, z.string(messages.reserveRequired).optional()),
});

/** Checks the input against the item's Period and turns it into a row. */
function toRow(values: PlannedItemInput, period: Period) {
  const parsed = itemInput.safeParse(values);
  if (!parsed.success) return firstIssue<PlannedItemField>(parsed.error);
  const v = parsed.data;

  if (v.kind !== "contribution" && !v.name) {
    return fail<PlannedItemField>(messages.planItemNameRequired, "name");
  }
  if (v.kind === "income" && !v.earnerId) return fail<PlannedItemField>(messages.earnerRequired, "earnerId");
  if (v.kind === "bill" && !v.categoryId) {
    return fail<PlannedItemField>(messages.categoryRequired, "categoryId");
  }
  if (v.kind === "contribution" && !v.reserveId) {
    return fail<PlannedItemField>(messages.reserveRequired, "reserveId");
  }
  if (![-1, 0, 1].some((by) => shiftPeriod(period, by) === periodOf(v.date))) {
    return fail<PlannedItemField>(messages.planDateTooFar, "date");
  }

  return {
    ok: true as const,
    row: {
      kind: v.kind,
      name: v.kind === "contribution" ? null : v.name,
      amount: v.amount,
      date: v.date,
      earnerId: v.kind === "income" ? (v.earnerId ?? null) : null,
      categoryId: v.kind === "bill" ? (v.categoryId ?? null) : null,
      reserveId: v.kind === "contribution" ? (v.reserveId ?? null) : null,
    },
  };
}

/** Database refusals a Partner can fix, by the name the database raises. */
const REFUSALS: Record<string, Failure<PlannedItemField>> = {
  opening_balance_missing: fail(messages.planNeedsOpeningBalance),
  plan_period_closed: fail(messages.planPeriodClosed),
  plan_item_fixed: fail(messages.planItemFixed, "kind"),
  plan_date_too_far: fail(messages.planDateTooFar, "date"),
  plan_link_mismatch: fail(messages.planLinkMismatch),
  plan_link_taken: fail(messages.planLinkTaken),
  plan_copy_source: fail(messages.planCopySource),
  category_archived: fail(messages.categoryArchived, "categoryId"),
  reserve_archived: fail(messages.reserveArchived, "reserveId"),
  budget_category_fixed: fail(messages.budgetCategoryFixed, "categoryId"),
  budget_category_card_bill: fail(messages.budgetCategoryCardBill, "categoryId"),
};

/** Marks a write that matched no row: the other Partner removed it meanwhile. */
const GONE = "gone";

/**
 * Runs one write in a savepoint and returns the rows it stored, so a refusal
 * rolls back only this write.
 */
async function write<T>(
  db: PartnerDb,
  query: (tx: PartnerDb) => Promise<T[]>,
): Promise<{ ok: true; rows: T[] } | { ok: false; error: DbError }> {
  try {
    return { ok: true, rows: await db.transaction((tx) => query(tx as PartnerDb)) };
  } catch (error) {
    return { ok: false, error: dbError(error) };
  }
}

/** Like `write`, for a write of one row: no row is reported as `GONE`. */
async function writeOne<T>(db: PartnerDb, query: (tx: PartnerDb) => Promise<T[]>) {
  const result = await write(db, query);
  if (result.ok && result.rows.length === 0) {
    return { ok: false as const, error: { code: GONE } as DbError };
  }
  return result;
}

/** Turns a database refusal into the pt-BR message a Partner should see. */
function failure<F extends string>(
  error: DbError,
  { gone = messages.planItemGone as string } = {},
): Failure<F> {
  if (error.code === GONE) return fail(gone);
  // Two Partners' writes waited on each other and the database cancelled this
  // one. Nothing was saved, and trying again works.
  if (error.code === "40P01" || error.code === "40001") return fail(messages.concurrentChange);
  // Linking to an item the other Partner deleted meanwhile.
  if (error.code === "23503" && error.message?.includes("transactions_planned_item_id_fkey")) {
    return fail(messages.planItemGone);
  }
  if (error.code === "23505") {
    const text = `${error.message} ${error.details ?? ""}`;
    if (text.includes("planned_items_one_contribution_per_reserve")) {
      return fail(messages.planReserveTaken, "reserveId" as F);
    }
    if (text.includes("budgets_one_per_category")) {
      return fail(messages.budgetCategoryTaken, "categoryId" as F);
    }
    if (text.includes("planned_items_copied_from_key") || text.includes("budgets_copied_from_key")) {
      return fail(messages.planAlreadyCopied);
    }
    if (text.includes("transactions_planned_item_id_key")) return fail(messages.planLinkTaken);
  }
  const known = error.message ? REFUSALS[error.message] : undefined;
  if (known) return known as Failure<F>;
  console.error("Plan change refused by the database", error);
  return fail(messages.unexpected);
}

/** Adds a Planned item to a Period's Plan. */
export async function createPlannedItem(
  db: PartnerDb,
  period: Period,
  values: PlannedItemInput,
): Promise<PlannedItemResult> {
  const valid = toRow(values, period);
  if (!valid.ok) return valid;
  const result = await writeOne(db, (tx) =>
    tx
      .insert(plannedItems)
      .values({ ...valid.row, period })
      .returning({ id: plannedItems.id }),
  );
  if (!result.ok) return failure(result.error);
  return { ok: true, id: result.rows[0].id };
}

/** Changes a Planned item's name, amount, date, and Earner, Category or Reserve. */
export async function updatePlannedItem(
  db: PartnerDb,
  id: string,
  period: Period,
  values: PlannedItemInput,
): Promise<PlannedItemResult> {
  const valid = toRow(values, period);
  if (!valid.ok) return valid;
  const result = await writeOne(db, (tx) =>
    tx
      .update(plannedItems)
      .set(valid.row)
      .where(eq(plannedItems.id, id))
      .returning({ id: plannedItems.id }),
  );
  if (!result.ok) return failure(result.error);
  return { ok: true, id: result.rows[0].id };
}

/** Removes a Planned item. A Transaction fulfilling it stays. */
export async function deletePlannedItem(
  db: PartnerDb,
  id: string,
): Promise<{ ok: true } | Failure> {
  const result = await writeOne(db, (tx) =>
    tx.delete(plannedItems).where(eq(plannedItems.id, id)).returning({ id: plannedItems.id }),
  );
  if (!result.ok) return failure(result.error);
  return { ok: true };
}

/** What the Budget form sends, as typed. */
export type BudgetInput = {
  categoryId: string;
  /** Unsigned, as typed: `800,00`. */
  amount: string;
};
export type BudgetField = keyof BudgetInput;
export type BudgetResult = { ok: true; id: string } | Failure<BudgetField>;

const budgetInput = z.object({
  categoryId: z.string(messages.categoryRequired).trim().min(1, messages.categoryRequired),
  amount: typedAmount({ allowZero: false }),
});

const BUDGET_GONE = { gone: messages.budgetGone };

/** Adds a Budget to a Period's Plan. */
export async function createBudget(
  db: PartnerDb,
  period: Period,
  values: BudgetInput,
): Promise<BudgetResult> {
  const parsed = budgetInput.safeParse(values);
  if (!parsed.success) return firstIssue<BudgetField>(parsed.error);
  const result = await writeOne(db, (tx) =>
    tx
      .insert(budgets)
      .values({ ...parsed.data, period })
      .returning({ id: budgets.id }),
  );
  if (!result.ok) return failure(result.error, BUDGET_GONE);
  return { ok: true, id: result.rows[0].id };
}

/** Changes a Budget's Category or amount. It stays in its Period. */
export async function updateBudget(
  db: PartnerDb,
  id: string,
  values: BudgetInput,
): Promise<BudgetResult> {
  const parsed = budgetInput.safeParse(values);
  if (!parsed.success) return firstIssue<BudgetField>(parsed.error);
  const result = await writeOne(db, (tx) =>
    tx.update(budgets).set(parsed.data).where(eq(budgets.id, id)).returning({ id: budgets.id }),
  );
  if (!result.ok) return failure(result.error, BUDGET_GONE);
  return { ok: true, id: result.rows[0].id };
}

/** Removes a Budget. Its Expenses stay. */
export async function deleteBudget(db: PartnerDb, id: string): Promise<{ ok: true } | Failure> {
  const result = await writeOne(db, (tx) =>
    tx.delete(budgets).where(eq(budgets.id, id)).returning({ id: budgets.id }),
  );
  if (!result.ok) return failure(result.error, BUDGET_GONE);
  return { ok: true };
}

/** One Budget with what it has spent, or null. */
export async function getBudget(db: PartnerDb, id: string): Promise<BudgetEntry | null> {
  const [row] = await db
    .select({ period: budgets.period })
    .from(budgets)
    .where(eq(budgets.id, id));
  if (!row) return null;
  return (await listBudgets(db, row.period)).find((budget) => budget.id === id) ?? null;
}

/** Links a recorded Transaction to a pending item. */
export async function link(
  db: PartnerDb,
  itemId: string,
  transactionId: string,
): Promise<{ ok: true } | Failure> {
  const result = await writeOne(db, (tx) =>
    tx
      .update(transactions)
      .set({ plannedItemId: itemId })
      // Linked meanwhile by the other Partner: no row matches.
      .where(and(eq(transactions.id, transactionId), isNull(transactions.plannedItemId)))
      .returning({ id: transactions.id }),
  );
  if (!result.ok && result.error.code === GONE) {
    // No row matched: linked meanwhile, or deleted.
    const [still] = await db
      .select({ id: transactions.id })
      .from(transactions)
      .where(eq(transactions.id, transactionId));
    return fail(still ? messages.planLinkTaken : messages.transactionGone);
  }
  if (!result.ok) return failure(result.error);
  return { ok: true };
}

const TRANSACTION_KIND: Record<PlannedItemKind, TransactionKind> = {
  income: "income",
  bill: "expense",
  contribution: "contribution",
};

/**
 * The row's quick "Pagar", "Receber" or "Guardar": records a pending item's
 * Transaction dated today, in the item's Period, with its name and its
 * Category, Earner or Reserve, and the amount as typed, linked to the item.
 * It goes through `createTransaction`, so the rules and messages are the
 * form's.
 */
export async function recordPlannedItem(
  db: PartnerDb,
  itemId: string,
  { amount }: { amount: string },
): Promise<{ ok: true } | Failure<"amount">> {
  const item = await getPlannedItem(db, itemId);
  if (!item) return fail(messages.planItemGone);
  if (item.link) return fail(messages.planLinkTaken);

  const result = await createTransaction(db, {
    kind: TRANSACTION_KIND[item.kind],
    amount,
    date: today(),
    period: item.period,
    description: item.name ?? undefined,
    categoryId: item.categoryId ?? undefined,
    earnerId: item.earnerId ?? undefined,
    reserveId: item.reserveId ?? undefined,
    plannedItemId: item.id,
  });
  if (result.ok) return { ok: true };
  if (result.field === "amount") return { ...result, field: "amount" };
  // The form's link messages suggest saving again without the link, which
  // this one-step action can't do: point at the page instead.
  if (result.field === "plannedItemId") {
    const instead: Record<string, string> = {
      [messages.planItemGoneOnRecord]: messages.planItemGone,
      [messages.planPeriodClosedOnRecord]: messages.planPeriodClosed,
    };
    return fail(instead[result.error] ?? messages.planLinkTaken);
  }
  return fail(result.error);
}

/** Makes a fulfilled item pending again, keeping its Transaction. */
export async function unlink(db: PartnerDb, itemId: string): Promise<{ ok: true } | Failure> {
  const result = await write(db, (tx) =>
    tx
      .update(transactions)
      .set({ plannedItemId: null })
      .where(eq(transactions.plannedItemId, itemId))
      .returning({ id: transactions.id }),
  );
  if (!result.ok) return failure(result.error);
  // Unlinked meanwhile by the other Partner, or its Transaction deleted.
  if (result.rows.length === 0) return fail(messages.planAlreadyUnlinked);
  return { ok: true };
}

// Copying -----------------------------------------------------------------------

export type CopyState =
  /** Can be chosen. */
  | "available"
  /** Its copy is already in this Plan: "já copiado". */
  | "copied"
  /** A contribution to a Reserve this Plan already plans. */
  | "reserve-planned"
  /** A Budget for a Category this Plan already budgets. */
  | "category-planned";

type CopyChoiceBase = {
  state: CopyState;
  /** Chosen in advance: every available one when the Plan is empty, none otherwise. */
  preselected: boolean;
};

/** A Planned item to copy. */
export type ItemCopyChoice = CopyChoiceBase & {
  type: "item";
  source: PlanEntry;
  /** The source's Category or Reserve is archived: a copy needs another, or none is made. */
  archived: "category" | "reserve" | null;
  /** Where the copy's date lands. */
  date: CalendarDate;
};

/** A Budget to copy. */
export type BudgetCopyChoice = CopyChoiceBase & {
  type: "budget";
  source: BudgetEntry;
  /**
   * The source's Category is archived, or no longer Variable: a copy needs
   * another, or none is made.
   */
  archived: "category" | "not-variable" | null;
};

export type CopyChoice = ItemCopyChoice | BudgetCopyChoice;

/**
 * The copy picker's rows, from the previous Period's items and Budgets and
 * this Plan's.
 */
export function copyChoicesFrom(
  previous: readonly PlanEntry[],
  current: readonly Pick<PlannedItem, "kind" | "reserveId" | "copiedFrom">[],
  previousBudgets: readonly BudgetEntry[] = [],
  currentBudgets: readonly Pick<Budget, "categoryId" | "copiedFrom">[] = [],
): CopyChoice[] {
  const copied = new Set(
    [...current, ...currentBudgets].map((item) => item.copiedFrom).filter(Boolean),
  );
  const plannedReserves = new Set(
    current.filter((item) => item.kind === "contribution").map((item) => item.reserveId),
  );
  const budgeted = new Set(currentBudgets.map((budget) => budget.categoryId));
  const empty = current.length === 0 && currentBudgets.length === 0;

  const items = previous.map((source): ItemCopyChoice => {
    const state: CopyState = copied.has(source.id)
      ? "copied"
      : source.kind === "contribution" && plannedReserves.has(source.reserveId)
        ? "reserve-planned"
        : "available";
    return {
      type: "item",
      source,
      state,
      preselected: empty && state === "available",
      archived: source.category?.archived
        ? "category"
        : source.reserve?.archived
          ? "reserve"
          : null,
      date: nextPeriodDate(source.date),
    };
  });
  const budgetChoices = previousBudgets.map((source): BudgetCopyChoice => {
    const state: CopyState = copied.has(source.id)
      ? "copied"
      : budgeted.has(source.categoryId)
        ? "category-planned"
        : "available";
    return {
      type: "budget",
      source,
      state,
      preselected: empty && state === "available",
      archived: source.category.archived
        ? "category"
        : !source.category.variable
          ? "not-variable"
          : null,
    };
  });
  return [...items, ...budgetChoices];
}

/** The copy picker for a Period's Plan. */
export async function copyChoices(db: PartnerDb, period: Period): Promise<CopyChoice[]> {
  const before = shiftPeriod(period, -1);
  const [previous, current, previousBudgets, currentBudgets] = await Promise.all([
    listPlan(db, before),
    listPlan(db, period),
    listBudgets(db, before),
    listBudgets(db, period),
  ]);
  return copyChoicesFrom(previous, current, previousBudgets, currentBudgets);
}

/**
 * A chosen item or Budget, by its id, with the active Category or Reserve
 * replacing an archived one (or, for a Budget, a Category no longer Variable).
 */
export type CopyInput = { sourceId: string; categoryId?: string; reserveId?: string };

const copyInput = z
  .array(
    z.object({
      sourceId: z.string(messages.required).min(1, messages.required),
      categoryId: z.preprocess(emptyAsUndefined, z.string(messages.categoryRequired).optional()),
      reserveId: z.preprocess(emptyAsUndefined, z.string(messages.reserveRequired).optional()),
    }),
    messages.planCopyNothingChosen,
  )
  .min(1, messages.planCopyNothingChosen);

/**
 * Copies chosen items and Budgets of the previous Period into this one's Plan,
 * items pending, all in one database transaction: either every copy is made or
 * none is.
 */
export async function copyFromPrevious(
  db: PartnerDb,
  period: Period,
  choices: readonly CopyInput[],
): Promise<{ ok: true; count: number } | Failure> {
  const parsed = copyInput.safeParse(choices);
  if (!parsed.success) return firstIssue(parsed.error);

  const before = shiftPeriod(period, -1);
  const [previousItems, previousBudgets] = await Promise.all([
    listPlan(db, before),
    listBudgets(db, before),
  ]);
  const items = new Map(previousItems.map((item) => [item.id, item]));
  const sourceBudgets = new Map(previousBudgets.map((budget) => [budget.id, budget]));
  const itemRows: (typeof plannedItems.$inferInsert & { copiedFrom: string })[] = [];
  const budgetRows: (typeof budgets.$inferInsert & { copiedFrom: string })[] = [];
  for (const choice of parsed.data) {
    const source = items.get(choice.sourceId);
    const budget = sourceBudgets.get(choice.sourceId);
    if (source) {
      itemRows.push({
        period,
        kind: source.kind,
        name: source.name,
        amount: source.amount,
        date: nextPeriodDate(source.date),
        earnerId: source.earnerId,
        categoryId: source.kind === "bill" ? (choice.categoryId ?? source.categoryId) : null,
        reserveId: source.kind === "contribution" ? (choice.reserveId ?? source.reserveId) : null,
        copiedFrom: source.id,
      });
    } else if (budget) {
      budgetRows.push({
        period,
        categoryId: choice.categoryId ?? budget.categoryId,
        amount: budget.amount,
        copiedFrom: budget.id,
      });
    } else {
      return fail(messages.planItemGone);
    }
  }

  const result = await write(db, async (tx) => [
    ...(itemRows.length > 0
      ? await tx.insert(plannedItems).values(itemRows).returning({ id: plannedItems.id })
      : []),
    ...(budgetRows.length > 0
      ? await tx.insert(budgets).values(budgetRows).returning({ id: budgets.id })
      : []),
  ]);
  if (!result.ok && result.error.message === "plan_copy_source") {
    // A chosen item or Budget deleted by the other Partner meanwhile no longer
    // counts as the previous Period's.
    const [stillItems, stillBudgets] = await Promise.all([
      listPlan(db, before),
      listBudgets(db, before),
    ]);
    const still = new Set([...stillItems, ...stillBudgets].map((row) => row.id));
    if ([...itemRows, ...budgetRows].some((row) => !still.has(row.copiedFrom))) {
      return fail(messages.planItemGone);
    }
  }
  if (!result.ok) return failure(result.error);
  return { ok: true, count: itemRows.length + budgetRows.length };
}
