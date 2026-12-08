import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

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

type Row = {
  id: string;
  name: string;
  color: CategoryColor;
  icon: CategoryIcon;
  starting_balance: number;
  archived_at: string | null;
};

const COLUMNS = "id, name, color, icon, starting_balance, archived_at";

async function balances(db: SupabaseClient, ids?: string[]) {
  let query = db.from("reserve_balances").select("reserve_id, balance");
  if (ids) query = query.in("reserve_id", ids);
  const { data, error } = await query.returns<{ reserve_id: string; balance: number }[]>();
  if (error) throw error;
  return new Map(data.map((row) => [row.reserve_id, row.balance]));
}

const toReserve = (row: Row, balance: Centavos): Reserve => ({
  id: row.id,
  name: row.name,
  color: row.color,
  icon: row.icon,
  startingBalance: row.starting_balance,
  balance,
  archivedAt: row.archived_at,
});

/** Active and archived Reserves with their balances, each sorted by name. */
export async function listReserves(db: SupabaseClient) {
  const [{ data, error }, held] = await Promise.all([
    db.from("reserves").select(COLUMNS).returns<Row[]>(),
    balances(db),
  ]);
  if (error) throw error;
  const reserves = data
    .map((row) => toReserve(row, held.get(row.id) ?? row.starting_balance))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return {
    active: reserves.filter((r) => r.archivedAt === null),
    archived: reserves.filter((r) => r.archivedAt !== null),
  };
}

/** An entry in a Reserve's history, with what was typed for it and who did. */
export type ReserveHistoryEntry = ReserveEntry & {
  description: string | null;
  recorder: Partner;
};

type PartnerRow = { user_id: string; display_name: string; avatar_color: Partner["avatarColor"] };
const PARTNER_COLUMNS = "user_id, display_name, avatar_color";
const toPartner = (row: PartnerRow): Partner => ({
  id: row.user_id,
  name: row.display_name,
  avatarColor: row.avatar_color,
});

/** One Reserve with its balance and every entry in its history, or null. */
export async function getReserve(
  db: SupabaseClient,
  id: string,
): Promise<{ reserve: Reserve; entries: ReserveHistoryEntry[] } | null> {
  const [reserve, held, moves, adjustments] = await Promise.all([
    db.from("reserves").select(COLUMNS).eq("id", id).maybeSingle<Row>(),
    balances(db, [id]),
    db
      .from("transactions")
      .select(
        `id, kind, amount, date, created_at, description, recorder:partners!created_by(${PARTNER_COLUMNS})`,
      )
      .eq("reserve_id", id)
      .returns<
        {
          id: string;
          kind: "contribution" | "withdrawal";
          amount: number;
          date: string;
          created_at: string;
          description: string | null;
          recorder: PartnerRow;
        }[]
      >(),
    db
      .from("balance_adjustments")
      .select(`id, amount, date, created_at, recorder:partners!created_by(${PARTNER_COLUMNS})`)
      .eq("reserve_id", id)
      .returns<
        { id: string; amount: number; date: string; created_at: string; recorder: PartnerRow }[]
      >(),
  ]);
  for (const result of [reserve, moves, adjustments]) {
    if (result.error) throw result.error;
  }
  if (!reserve.data) return null;

  const entries: ReserveHistoryEntry[] = [
    ...moves.data!.map((t) => ({
      id: t.id,
      kind: t.kind,
      amount: t.amount,
      date: t.date,
      createdAt: t.created_at,
      description: t.description,
      recorder: toPartner(t.recorder),
    })),
    ...adjustments.data!.map((a) => ({
      id: a.id,
      kind: "adjustment" as const,
      amount: a.amount,
      date: a.date,
      createdAt: a.created_at,
      description: null,
      recorder: toPartner(a.recorder),
    })),
  ];
  return {
    reserve: toReserve(reserve.data, held.get(id) ?? reserve.data.starting_balance),
    entries,
  };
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

type DbError = { code?: string; message?: string };

/** Turns a database refusal into the pt-BR message a Partner should see. */
function failure<F extends string>(
  error: DbError,
  {
    nameClash = messages.reserveNameInUse,
    gone = messages.reserveGone,
  }: { nameClash?: string; gone?: string } = {},
): Failure<F> {
  if (error.code === "23505") return { ok: false, error: nameClash };
  if (error.code === "PGRST116") return { ok: false, error: gone };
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

async function saved(db: SupabaseClient, row: Row): Promise<ReserveResult> {
  const held = await balances(db, [row.id]);
  return { ok: true, reserve: toReserve(row, held.get(row.id) ?? row.starting_balance) };
}

function toRow(values: ReserveInput) {
  const parsed = reserveInput.safeParse(values);
  if (!parsed.success) return firstIssue<ReserveField>(parsed.error);
  const { name, color, icon, startingBalance } = parsed.data;
  return { ok: true as const, row: { name, color, icon, starting_balance: startingBalance } };
}

export async function createReserve(
  db: SupabaseClient,
  values: ReserveInput,
): Promise<ReserveResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const { data, error } = await db
    .from("reserves")
    .insert(valid.row)
    .select(COLUMNS)
    .single<Row>();
  if (error) return failure(error);
  return saved(db, data);
}

/** Renames a Reserve, or changes its colour, icon or Starting balance. */
export async function updateReserve(
  db: SupabaseClient,
  id: string,
  values: ReserveInput,
): Promise<ReserveResult> {
  const valid = toRow(values);
  if (!valid.ok) return valid;
  const { data, error } = await db
    .from("reserves")
    .update(valid.row)
    .eq("id", id)
    .select(COLUMNS)
    .single<Row>();
  if (error) {
    const refused = failure<ReserveField>(error);
    // Only the Starting balance can take a Reserve below zero here.
    return error.message === "reserve_negative_balance"
      ? { ...refused, field: "startingBalance" }
      : refused;
  }
  return saved(db, data);
}

async function setArchived(
  db: SupabaseClient,
  id: string,
  archivedAt: string | null,
): Promise<ReserveResult> {
  const { data, error } = await db
    .from("reserves")
    .update({ archived_at: archivedAt })
    .eq("id", id)
    .select(COLUMNS)
    .single<Row>();
  if (error) return failure(error, { nameClash: messages.reserveRestoreNameClash });
  return saved(db, data);
}

/** Hides an empty Reserve from new Contributions and Withdrawals, keeping its history. */
export function archiveReserve(db: SupabaseClient, id: string) {
  return setArchived(db, id, new Date().toISOString());
}

/** Makes an archived Reserve active again, with its history. */
export function restoreReserve(db: SupabaseClient, id: string) {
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
  db: SupabaseClient,
  reserveId: string,
  values: AdjustmentInput,
): Promise<AdjustmentResult> {
  const parsed = recordInput.safeParse(values);
  if (!parsed.success) return firstIssue<AdjustmentField>(parsed.error);

  const { data, error } = await db.rpc("record_balance_adjustment", {
    reserve_id: reserveId,
    real_balance: parsed.data.realBalance,
    on_date: parsed.data.date,
  });
  if (error) {
    if (error.message === "adjustment_unchanged") {
      return { ok: false, error: messages.adjustmentUnchanged, field: "realBalance" };
    }
    if (error.message === "reserve_missing") return { ok: false, error: messages.reserveGone };
    return adjustmentFailure<AdjustmentField>(error);
  }
  return { ok: true, id: data as string };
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
  db: SupabaseClient,
  id: string,
  values: AdjustmentEditInput,
): Promise<{ ok: true; id: string } | Failure<AdjustmentEditField>> {
  const parsed = editInput.safeParse(values);
  if (!parsed.success) return firstIssue<AdjustmentEditField>(parsed.error);
  const { amount, loss, date } = parsed.data;

  const { error } = await db
    .from("balance_adjustments")
    .update({ amount: loss ? -amount : amount, date })
    .eq("id", id)
    .select("id")
    .single();
  if (error) return adjustmentFailure<AdjustmentEditField>(error);
  return { ok: true, id };
}

export async function deleteAdjustment(
  db: SupabaseClient,
  id: string,
): Promise<{ ok: true } | Failure> {
  const { error } = await db.from("balance_adjustments").delete().eq("id", id).select("id").single();
  if (error) return failure(error, { gone: messages.adjustmentGone });
  return { ok: true };
}
