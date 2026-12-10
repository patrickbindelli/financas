import { eq, inArray, sql } from "drizzle-orm";
import { z } from "zod";

import { type DbError, dbError } from "@/db/errors";
import type { PartnerDb } from "@/db/partner";
import { balanceAdjustments, partners, reserveBalances, reserves, transactions } from "@/db/schema";

import {
  CATEGORY_COLORS,
  CATEGORY_ICON_KEYS,
  type CategoryColor,
  type CategoryIcon,
} from "@/lib/categories/appearance";
import type { CalendarDate } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type { Centavos } from "@/lib/money/money";
import type { Partner } from "@/lib/transactions/transactions";
import { type Failure, firstIssue, pastDate, typedAmount } from "@/lib/validation";

/** A Reserve with what it holds now. Colours and icons are the Categories'. */
export type Reserve = {
  id: string;
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
  startingBalance: Centavos;
  balance: Centavos;
  archivedAt: string | null;
};

export type Adjustment = { amount: Centavos; direction: "yield" | "loss" };

/**
 * The Balance adjustment that takes a Reserve from its `current` balance to
 * the `real` one a Partner sees at the bank, or null when they already match.
 */
export function adjustmentFrom(real: Centavos, current: Centavos): Adjustment | null {
  const amount = real - current;
  if (amount === 0) return null;
  return { amount, direction: amount > 0 ? "yield" : "loss" };
}

/**
 * Something that changed a Reserve's balance: a Contribution or Withdrawal
 * (both Transactions), or a Balance adjustment, whose `amount` is signed.
 */
export type ReserveEntry = {
  id: string;
  kind: "contribution" | "withdrawal" | "adjustment";
  amount: Centavos;
  date: CalendarDate;
  createdAt: string;
};

export type StartingLine = { kind: "starting"; amount: Centavos; balance: Centavos };
export type HistoryLine<E extends ReserveEntry> = (E & { balance: Centavos }) | StartingLine;

/** How an entry changes the Reserve's balance. */
function effect(entry: ReserveEntry): Centavos {
  return entry.kind === "withdrawal" ? -entry.amount : entry.amount;
}

/**
 * A Reserve's history, newest first (by date, then by when it was recorded),
 * each entry with the balance after it, and the Starting balance last. A
 * backdated Withdrawal can make an earlier balance negative; it is shown as it
 * is, since only the current balance is kept from going below zero.
 */
export function historyOf<E extends ReserveEntry>(
  startingBalance: Centavos,
  entries: readonly E[],
): HistoryLine<E>[] {
  const oldestFirst = [...entries].sort(
    (a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt),
  );
  let balance = startingBalance;
  const lines: HistoryLine<E>[] = oldestFirst.map((entry) => {
    balance += effect(entry);
    return { ...entry, balance };
  });
  return [...lines.reverse(), { kind: "starting", amount: startingBalance, balance: startingBalance }];
}

// Reading -----------------------------------------------------------------------

const COLUMNS = {
  id: reserves.id,
  name: reserves.name,
  color: reserves.color,
  icon: reserves.icon,
  startingBalance: reserves.startingBalance,
  archivedAt: reserves.archivedAt,
};

type Row = Omit<Reserve, "balance" | "color" | "icon"> & { color: string; icon: string };

async function balances(db: PartnerDb, ids?: string[]) {
  const query = db.select().from(reserveBalances);
  const rows = await (ids ? query.where(inArray(reserveBalances.reserveId, ids)) : query);
  return new Map(rows.map((row) => [row.reserveId, row.balance]));
}

const toReserve = (row: Row, balance: Centavos): Reserve => ({
  ...row,
  color: row.color as CategoryColor,
  icon: row.icon as CategoryIcon,
  balance,
});

/** Active and archived Reserves with their balances, each sorted by name. */
export async function listReserves(db: PartnerDb) {
  const [rows, held] = await Promise.all([db.select(COLUMNS).from(reserves), balances(db)]);
  const all = rows
    .map((row) => toReserve(row, held.get(row.id) ?? row.startingBalance))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return {
    active: all.filter((r) => r.archivedAt === null),
    archived: all.filter((r) => r.archivedAt !== null),
  };
}

/** An entry in a Reserve's history, with what was typed for it and who did. */
export type ReserveHistoryEntry = ReserveEntry & {
  description: string | null;
  recorder: Partner;
};

const recorderColumns = {
  id: partners.userId,
  name: partners.displayName,
  avatarColor: partners.avatarColor,
};

/** One Reserve with its balance and every entry in its history, or null. */
export async function getReserve(
  db: PartnerDb,
  id: string,
): Promise<{ reserve: Reserve; entries: ReserveHistoryEntry[] } | null> {
  const [[reserve], held, moves, adjustments] = await Promise.all([
    db.select(COLUMNS).from(reserves).where(eq(reserves.id, id)),
    balances(db, [id]),
    db
      .select({
        id: transactions.id,
        kind: transactions.kind,
        amount: transactions.amount,
        date: transactions.date,
        createdAt: transactions.createdAt,
        description: transactions.description,
        recorder: recorderColumns,
      })
      .from(transactions)
      .innerJoin(partners, eq(partners.userId, transactions.createdBy))
      .where(eq(transactions.reserveId, id)),
    db
      .select({
        id: balanceAdjustments.id,
        amount: balanceAdjustments.amount,
        date: balanceAdjustments.date,
        createdAt: balanceAdjustments.createdAt,
        recorder: recorderColumns,
      })
      .from(balanceAdjustments)
      .innerJoin(partners, eq(partners.userId, balanceAdjustments.createdBy))
      .where(eq(balanceAdjustments.reserveId, id)),
  ]);
  if (!reserve) return null;

  const entries: ReserveHistoryEntry[] = [
    ...moves.map((t) => ({ ...t, kind: t.kind as "contribution" | "withdrawal" })),
    ...adjustments.map((a) => ({ ...a, kind: "adjustment" as const, description: null })),
  ];
  return { reserve: toReserve(reserve, held.get(id) ?? reserve.startingBalance), entries };
}

// Writing -----------------------------------------------------------------------

/** Database refusals a Partner can fix, by the name the database raises. */
const REFUSALS: Record<string, string> = {
  reserve_negative_balance: messages.reserveNegativeBalance,
  reserve_archived: messages.reserveArchived,
  reserve_not_empty: messages.reserveNotEmpty,
  opening_balance_missing: messages.reserveNeedsOpeningBalance,
  transaction_future_date: messages.futureDate,
  transaction_before_opening_balance: messages.beforeOpeningBalance,
};

/** Marks a write that matched no row: the other Partner removed it meanwhile. */
const GONE = "gone";

/**
 * Runs one write in a savepoint and returns what the database stored, so a
 * refusal rolls back only this write. An empty result is reported as `GONE`.
 */
async function write<T>(
  db: PartnerDb,
  query: (tx: PartnerDb) => Promise<T[]>,
): Promise<{ ok: true; row: T } | { ok: false; error: DbError }> {
  try {
    const [row] = await db.transaction((tx) => query(tx as PartnerDb));
    if (!row) return { ok: false, error: { code: GONE } };
    return { ok: true, row };
  } catch (error) {
    return { ok: false, error: dbError(error) };
  }
}

/** Turns a database refusal into the pt-BR message a Partner should see. */
function failure<F extends string>(
  error: DbError,
  {
    nameClash = messages.reserveNameInUse,
    gone = messages.reserveGone,
  }: { nameClash?: string; gone?: string } = {},
): Failure<F> {
  if (error.code === "23505") return { ok: false, error: nameClash };
  if (error.code === GONE) return { ok: false, error: gone };
  const known = error.message ? REFUSALS[error.message] : undefined;
  if (known) return { ok: false, error: known };
  console.error("Reserve change refused by the database", error);
  return { ok: false, error: messages.unexpected };
}

const reserveInput = z.object({
  name: z.string(messages.reserveNameRequired).trim().min(1, messages.reserveNameRequired).max(60),
  color: z.enum(CATEGORY_COLORS, messages.categoryColorRequired),
  icon: z.enum(CATEGORY_ICON_KEYS as [CategoryIcon, ...CategoryIcon[]], messages.categoryIconRequired),
  startingBalance: z.preprocess(
    (value) => (value === undefined || (typeof value === "string" && value.trim() === "") ? "0" : value),
    typedAmount({ allowZero: true }),
  ),
});

/** What the Reserve form sends, as typed. */
export type ReserveInput = {
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
  /** As typed: `25.000,00`. Empty or left out is R$ 0,00. */
  startingBalance?: string;
};
export type ReserveField = keyof ReserveInput;
export type ReserveResult = { ok: true; reserve: Reserve } | Failure<ReserveField>;

async function saved(db: PartnerDb, row: Row): Promise<ReserveResult> {
  const held = await balances(db, [row.id]);
  return { ok: true, reserve: toReserve(row, held.get(row.id) ?? row.startingBalance) };
}

function toRow(values: ReserveInput) {
  const parsed = reserveInput.safeParse(values);
  if (!parsed.success) return firstIssue<ReserveField>(parsed.error);
  const { name, color, icon, startingBalance } = parsed.data;
  return { ok: true as const, row: { name, color, icon, startingBalance } };
}

export async function createReserve(
  db: PartnerDb,
  values: ReserveInput,
): Promise<ReserveResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const result = await write(db, (tx) => tx.insert(reserves).values(valid.row).returning(COLUMNS));
  if (!result.ok) return failure(result.error);
  return saved(db, result.row);
}

/** Renames a Reserve, or changes its colour, icon or Starting balance. */
export async function updateReserve(
  db: PartnerDb,
  id: string,
  values: ReserveInput,
): Promise<ReserveResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const result = await write(db, (tx) =>
    tx.update(reserves).set(valid.row).where(eq(reserves.id, id)).returning(COLUMNS),
  );
  if (!result.ok) {
    const refused = failure<ReserveField>(result.error);
    // Only the Starting balance can take a Reserve below zero here.
    return result.error.message === "reserve_negative_balance"
      ? { ...refused, field: "startingBalance" }
      : refused;
  }
  return saved(db, result.row);
}

async function setArchived(
  db: PartnerDb,
  id: string,
  archivedAt: string | null,
): Promise<ReserveResult> {
  const result = await write(db, (tx) =>
    tx.update(reserves).set({ archivedAt }).where(eq(reserves.id, id)).returning(COLUMNS),
  );
  if (!result.ok) return failure(result.error, { nameClash: messages.reserveRestoreNameClash });
  return saved(db, result.row);
}

/** Hides an empty Reserve from new Contributions and Withdrawals, keeping its history. */
export function archiveReserve(db: PartnerDb, id: string) {
  return setArchived(db, id, new Date().toISOString());
}

/** Makes an archived Reserve active again, with its history. */
export function restoreReserve(db: PartnerDb, id: string) {
  return setArchived(db, id, null);
}

// Balance adjustments -------------------------------------------------------

const recordInput = z.object({
  /** The real balance a Partner sees at the bank, as typed. */
  realBalance: typedAmount({ allowZero: true }),
  date: pastDate,
});

export type AdjustmentInput = z.input<typeof recordInput>;
export type AdjustmentField = keyof AdjustmentInput;
export type AdjustmentResult = { ok: true; id: string } | Failure<AdjustmentField>;

/** An adjustment refused for its date points at the date field. */
function adjustmentFailure<F extends "date" | string>(error: DbError): Failure<F> {
  if (error.message === "opening_balance_missing") {
    return { ok: false, error: messages.adjustmentNeedsOpeningBalance };
  }
  const refused = failure<F>(error, { gone: messages.adjustmentGone });
  return error.message?.startsWith("transaction_") ? { ...refused, field: "date" as F } : refused;
}

/**
 * Records a Balance adjustment from the real balance a Partner entered: the
 * difference from the balance the app has at the moment it is saved, worked
 * out by the database under a lock on the Reserve. A real balance equal to it
 * saves nothing.
 */
export async function recordAdjustment(
  db: PartnerDb,
  reserveId: string,
  values: AdjustmentInput,
): Promise<AdjustmentResult> {
  const parsed = recordInput.safeParse(values);
  if (!parsed.success) return firstIssue<AdjustmentField>(parsed.error);
  const { realBalance, date } = parsed.data;

  const result = await write(db, async (tx) => {
    // `pg` and PGlite both answer with `rows`.
    const { rows } = (await tx.execute(
      sql`select public.record_balance_adjustment(${reserveId}::uuid, ${realBalance}::bigint, ${date}::date) as id`,
    )) as unknown as { rows: { id: string }[] };
    return rows;
  });
  if (!result.ok) {
    const { error } = result;
    if (error.message === "adjustment_unchanged") {
      return { ok: false, error: messages.adjustmentUnchanged, field: "realBalance" };
    }
    if (error.message === "reserve_missing") return { ok: false, error: messages.reserveGone };
    return adjustmentFailure<AdjustmentField>(error);
  }
  return { ok: true, id: result.row.id };
}

const editInput = z.object({
  /** The difference, unsigned as typed: `23,17`. */
  amount: typedAmount({ allowZero: false }),
  /** Stores the difference as a loss rather than a yield. */
  loss: z.boolean().optional(),
  date: pastDate,
});

export type AdjustmentEditInput = z.input<typeof editInput>;
export type AdjustmentEditField = keyof AdjustmentEditInput;

/** Changes a Balance adjustment's stored difference and date. */
export async function updateAdjustment(
  db: PartnerDb,
  id: string,
  values: AdjustmentEditInput,
): Promise<{ ok: true; id: string } | Failure<AdjustmentEditField>> {
  const parsed = editInput.safeParse(values);
  if (!parsed.success) return firstIssue<AdjustmentEditField>(parsed.error);
  const { amount, loss, date } = parsed.data;

  const result = await write(db, (tx) =>
    tx
      .update(balanceAdjustments)
      .set({ amount: loss ? -amount : amount, date })
      .where(eq(balanceAdjustments.id, id))
      .returning({ id: balanceAdjustments.id }),
  );
  if (!result.ok) return adjustmentFailure<AdjustmentEditField>(result.error);
  return { ok: true, id };
}

export async function deleteAdjustment(
  db: PartnerDb,
  id: string,
): Promise<{ ok: true } | Failure> {
  const result = await write(db, (tx) =>
    tx
      .delete(balanceAdjustments)
      .where(eq(balanceAdjustments.id, id))
      .returning({ id: balanceAdjustments.id }),
  );
  if (!result.ok) return failure(result.error, { gone: messages.adjustmentGone });
  return { ok: true };
}
