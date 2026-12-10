import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { z } from "zod";

import { type DbError, dbError } from "@/db/errors";
import type { PartnerDb } from "@/db/partner";
import { categories, partners, plannedItems, reserves, transactions } from "@/db/schema";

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
 * The Leftover a Period is heading for: what it has now, plus the incomes still
 * to come, minus the bills and contributions still to go out. A fulfilled item
 * counts only through its Transaction, which the Leftover already holds.
 */
export function projectedLeftover(
  leftover: Centavos,
  items: readonly Pick<PlannedItem, "kind" | "amount" | "link">[],
): Centavos {
  return projectedParts(leftover, items).projected;
}

/**
 * The Projected leftover as the sum the Plan page shows: the Leftover so far,
 * plus the incomes still to come, minus the bills still to pay, minus the
 * contributions still to make.
 */
export function projectedParts(
  leftover: Centavos,
  items: readonly Pick<PlannedItem, "kind" | "amount" | "link">[],
) {
  const summary = planSummary(items);
  const toCome = summary.income.pending;
  const toPay = summary.bill.pending;
  const toSetAside = summary.contribution.pending;
  return {
    soFar: leftover,
    toCome,
    toPay,
    toSetAside,
    projected: leftover + toCome - toPay - toSetAside,
  };
}

/** Per kind: the planned total, the total of linked Transactions, and what's still pending. */
export type PlanTotals = { planned: Centavos; actual: Centavos; pending: Centavos };

/**
 * A Plan's planned total per kind, against the total of the Transactions
 * linked to its items, and the planned amount of the items still pending.
 */
export function planSummary(
  items: readonly Pick<PlannedItem, "kind" | "amount" | "link">[],
): Record<PlannedItemKind, PlanTotals> {
  const summary = {
    income: { planned: 0, actual: 0, pending: 0 },
    bill: { planned: 0, actual: 0, pending: 0 },
    contribution: { planned: 0, actual: 0, pending: 0 },
  };
  for (const item of items) {
    summary[item.kind].planned += item.amount;
    summary[item.kind].actual += item.link?.amount ?? 0;
    if (!item.link) summary[item.kind].pending += item.amount;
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
    if (text.includes("planned_items_copied_from_key")) return fail(messages.planAlreadyCopied);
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
  | "reserve-planned";

export type CopyChoice = {
  source: PlanEntry;
  state: CopyState;
  /** Chosen in advance: every available item when the Plan is empty, none otherwise. */
  preselected: boolean;
  /** The source's Category or Reserve is archived: a copy needs another, or none is made. */
  archived: "category" | "reserve" | null;
  /** Where the copy's date lands. */
  date: CalendarDate;
};

/** The copy picker's rows, from the previous Period's items and this Plan's. */
export function copyChoicesFrom(
  previous: readonly PlanEntry[],
  current: readonly Pick<PlannedItem, "kind" | "reserveId" | "copiedFrom">[],
): CopyChoice[] {
  const copied = new Set(current.map((item) => item.copiedFrom).filter(Boolean));
  const planned = new Set(
    current.filter((item) => item.kind === "contribution").map((item) => item.reserveId),
  );
  return previous.map((source) => {
    const state: CopyState = copied.has(source.id)
      ? "copied"
      : source.kind === "contribution" && planned.has(source.reserveId)
        ? "reserve-planned"
        : "available";
    return {
      source,
      state,
      preselected: current.length === 0 && state === "available",
      archived: source.category?.archived
        ? "category"
        : source.reserve?.archived
          ? "reserve"
          : null,
      date: nextPeriodDate(source.date),
    };
  });
}

/** The copy picker for a Period's Plan. */
export async function copyChoices(db: PartnerDb, period: Period): Promise<CopyChoice[]> {
  const [previous, current] = await Promise.all([
    listPlan(db, shiftPeriod(period, -1)),
    listPlan(db, period),
  ]);
  return copyChoicesFrom(previous, current);
}

/** A chosen item, with the active Category or Reserve replacing an archived one. */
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
 * Copies chosen items of the previous Period into this one's Plan, pending,
 * all in one statement: either every copy is made or none is.
 */
export async function copyFromPrevious(
  db: PartnerDb,
  period: Period,
  choices: readonly CopyInput[],
): Promise<{ ok: true; count: number } | Failure> {
  const parsed = copyInput.safeParse(choices);
  if (!parsed.success) return firstIssue(parsed.error);

  const sources = new Map(
    (await listPlan(db, shiftPeriod(period, -1))).map((item) => [item.id, item]),
  );
  const rows: (typeof plannedItems.$inferInsert & { copiedFrom: string })[] = [];
  for (const choice of parsed.data) {
    const source = sources.get(choice.sourceId);
    if (!source) return fail(messages.planItemGone);
    rows.push({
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
  }

  const result = await write(db, (tx) =>
    tx.insert(plannedItems).values(rows).returning({ id: plannedItems.id }),
  );
  if (!result.ok && result.error.message === "plan_copy_source") {
    // A chosen item deleted by the other Partner meanwhile no longer counts
    // as the previous Period's.
    const still = new Set((await listPlan(db, shiftPeriod(period, -1))).map((item) => item.id));
    if (rows.some((row) => !still.has(row.copiedFrom))) return fail(messages.planItemGone);
  }
  if (!result.ok) return failure(result.error);
  return { ok: true, count: rows.length };
}
