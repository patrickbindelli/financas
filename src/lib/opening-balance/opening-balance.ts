import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import type { CalendarDate } from "@/lib/dates/dates";
import { messages } from "@/lib/messages";
import type { Centavos } from "@/lib/money/money";
import { type Failure, firstIssue, pastDate, typedAmount } from "@/lib/validation";

export type OpeningBalance = { amount: Centavos; date: CalendarDate };

/** What the form sends: the amount as typed, unsigned, with "Saldo negativo". */
export type OpeningBalanceInput = {
  amount: string;
  negative: boolean;
  date: string;
};

type Field = "amount" | "date";

const input = z.object({
  amount: typedAmount({ allowZero: true }),
  negative: z.boolean(),
  date: pastDate,
});

/** The Opening balance, or null before one is set. */
export async function getOpeningBalance(db: SupabaseClient): Promise<OpeningBalance | null> {
  const { data, error } = await db
    .from("opening_balance")
    .select("amount, date")
    .maybeSingle<OpeningBalance>();
  if (error) throw error;
  return data;
}

/** Sets the Opening balance, or changes it. */
export async function setOpeningBalance(
  db: SupabaseClient,
  values: OpeningBalanceInput,
): Promise<{ ok: true } | Failure<Field>> {
  const parsed = input.safeParse(values);
  if (!parsed.success) return firstIssue<Field>(parsed.error);
  const { amount, negative, date } = parsed.data;

  const { error } = await db
    .from("opening_balance")
    .upsert({ id: true, amount: negative ? -amount : amount, date })
    .select("id")
    .single();
  if (!error) return { ok: true };

  if (error.message === "opening_balance_future_date") {
    return { ok: false, field: "date", error: messages.futureDate };
  }
  if (error.message === "opening_balance_after_transactions") {
    return { ok: false, field: "date", error: messages.openingBalanceAfterTransactions };
  }
  if (error.message === "opening_balance_after_adjustments") {
    return { ok: false, field: "date", error: messages.openingBalanceAfterAdjustments };
  }
  console.error("Opening balance refused by the database", error);
  return { ok: false, error: messages.unexpected };
}

/**
 * What the shared account should hold now: the Opening balance plus every
 * Income and Withdrawal, minus every Expense and Contribution. Null before an
 * Opening balance is set.
 */
export async function getExpectedBalance(db: SupabaseClient): Promise<Centavos | null> {
  const { data, error } = await db
    .from("expected_balance")
    .select("amount")
    .maybeSingle<{ amount: Centavos }>();
  if (error) throw error;
  return data?.amount ?? null;
}
