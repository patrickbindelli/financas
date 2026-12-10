import { z } from "zod";

import { type DbError, dbError } from "@/db/errors";
import type { PartnerDb } from "@/db/partner";
import { expectedBalance, openingBalance } from "@/db/schema";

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
export async function getOpeningBalance(db: PartnerDb): Promise<OpeningBalance | null> {
  const [row] = await db
    .select({ amount: openingBalance.amount, date: openingBalance.date })
    .from(openingBalance);
  return row ?? null;
}

/** Sets the Opening balance, or changes it. */
export async function setOpeningBalance(
  db: PartnerDb,
  values: OpeningBalanceInput,
): Promise<{ ok: true } | Failure<Field>> {
  const parsed = input.safeParse(values);
  if (!parsed.success) return firstIssue<Field>(parsed.error);
  const { amount, negative, date } = parsed.data;

  const row = { amount: negative ? -amount : amount, date };
  try {
    await db.transaction((tx) =>
      tx
        .insert(openingBalance)
        .values({ id: true, ...row })
        .onConflictDoUpdate({ target: openingBalance.id, set: row }),
    );
    return { ok: true };
  } catch (thrown) {
    return failure(dbError(thrown));
  }
}

/** Turns a database refusal into the pt-BR message a Partner should see. */
function failure(error: DbError): Failure<Field> {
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
export async function getExpectedBalance(db: PartnerDb): Promise<Centavos | null> {
  const [row] = await db.select({ amount: expectedBalance.amount }).from(expectedBalance);
  return row?.amount ?? null;
}
