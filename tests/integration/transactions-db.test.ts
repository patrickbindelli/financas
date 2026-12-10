import { eq, sql } from "drizzle-orm";
import type { PgUpdateSetSource } from "drizzle-orm/pg-core";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { PartnerDb } from "@/db/partner";
import * as schema from "@/db/schema";
import { type CalendarDate, periodOf, shiftPeriod, today } from "@/lib/dates/dates";
import { PERIOD_CASES } from "@/lib/dates/period-cases";

import { asPartner, attempt, db, deleteTestCategories, partnerIds, resetLedger, TEST_PREFIX } from "./db";

const { transactions, categories, openingBalance } = schema;

let mercado: string;

/** A date `n` days before today in São Paulo. */
function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const OPENING_DATE = daysAgo(90);

/** Runs `fn` acting for Ana, as a request of hers would. */
const ana = <T,>(fn: (tx: PartnerDb) => Promise<T>) => asPartner("partnerA", fn);

async function categoryNamed(name: string) {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, name));
  return row.id;
}

beforeAll(async () => {
  mercado = await categoryNamed("Mercado");
});
beforeEach(resetLedger);
afterAll(deleteTestCategories);

async function setOpeningBalance(date = OPENING_DATE, amount = 100_000) {
  await ana((tx) => tx.insert(openingBalance).values({ amount, date }));
}

type Row = Partial<typeof transactions.$inferInsert>;

const expense = (fields: Row = {}): Row => ({
  kind: "expense",
  amount: 4590,
  date: daysAgo(1),
  categoryId: mercado,
  ...fields,
});

const income = (fields: Row = {}): Row => ({
  kind: "income",
  amount: 800_000,
  date: daysAgo(1),
  earnerId: partnerIds.partnerA,
  ...fields,
});

/**
 * Inserts a Transaction as Ana. The Period follows the date unless given, and
 * the Recorder is left to the database.
 */
function insert(row: Row) {
  return attempt(async () => {
    const [stored] = await ana((tx) =>
      tx
        .insert(transactions)
        .values({ period: sql`null`, createdBy: sql`null`, ...row } as typeof transactions.$inferInsert)
        .returning(),
    );
    return stored;
  });
}

/** Changes a Transaction as Ana, returning the stored row. */
function update(id: string, values: PgUpdateSetSource<typeof transactions>) {
  return attempt(async () => {
    const [stored] = await ana((tx) =>
      tx.update(transactions).set(values).where(eq(transactions.id, id)).returning(),
    );
    return stored;
  });
}

async function archivedCategory() {
  const [row] = await ana((tx) =>
    tx
      .insert(categories)
      .values({ name: `${TEST_PREFIX} Arquivada ${crypto.randomUUID()}`, kind: "fixed" })
      .returning({ id: categories.id }),
  );
  return row.id;
}

async function archive(id: string) {
  await ana((tx) =>
    tx.update(categories).set({ archivedAt: new Date().toISOString() }).where(eq(categories.id, id)),
  );
}

describe("period_of", () => {
  it.each(PERIOD_CASES)("agrees with periodOf for %s", async (date, period) => {
    const { rows } = await db.execute<{ period: string }>(
      sql`select public.period_of(${date}::date)::text as period`,
    );
    expect(rows[0].period).toBe(period);
    expect(periodOf(date)).toBe(period);
  });
});

describe("Transactions need an Opening balance", () => {
  it("rejects a Transaction while there is no Opening balance", async () => {
    const { error } = await insert(expense());
    expect(error?.message).toMatch(/opening_balance_missing/);
  });

  it("rejects a Transaction dated before the Opening balance", async () => {
    await setOpeningBalance();
    const { error } = await insert(expense({ date: daysAgo(91) }));
    expect(error?.message).toMatch(/transaction_before_opening_balance/);
  });

  it("accepts a Transaction on the Opening balance date", async () => {
    await setOpeningBalance();
    const { error } = await insert(expense({ date: OPENING_DATE }));
    expect(error).toBeNull();
  });
});

describe("Transaction rules held by the database", () => {
  beforeEach(() => setOpeningBalance());

  it("rejects a future date", async () => {
    const tomorrow = daysAgo(-1);
    const { error } = await insert(expense({ date: tomorrow }));
    expect(error?.message).toMatch(/transaction_future_date/);
  });

  it("accepts today", async () => {
    const { error } = await insert(expense({ date: today() }));
    expect(error).toBeNull();
  });

  it("records who created it", async () => {
    const { data } = await insert(expense());
    expect(data?.createdBy).toBe(partnerIds.partnerA);
  });

  it.each([
    ["has a Category", () => income({ categoryId: mercado })],
    ["has no Earner", () => income({ earnerId: null })],
    ["is zero", () => income({ amount: 0 })],
    ["is negative", () => income({ amount: -100 })],
  ])("rejects an Income that %s", async (_, row) => {
    const { error } = await insert(row());
    expect(error?.message).toMatch(/transactions_income_shape/);
  });

  it.each([
    ["has no Category", () => expense({ categoryId: null })],
    ["is zero", () => expense({ amount: 0 })],
    ["has an Earner", () => expense({ earnerId: partnerIds.partnerA })],
  ])("rejects an Expense that %s", async (_, row) => {
    const { error } = await insert(row());
    expect(error?.message).toMatch(/transactions_expense_shape/);
  });

  it("accepts a negative Expense, a refund", async () => {
    const { error } = await insert(expense({ amount: -20_000 }));
    expect(error).toBeNull();
  });

  it("rejects a new Expense in an archived Category", async () => {
    const id = await archivedCategory();
    await archive(id);
    const { error } = await insert(expense({ categoryId: id }));
    expect(error?.message).toMatch(/category_archived/);
  });

  it("rejects moving an Expense into an archived Category", async () => {
    const id = await archivedCategory();
    await archive(id);
    const { data } = await insert(expense());
    const { error } = await update(data!.id, { categoryId: id });
    expect(error?.message).toMatch(/category_archived/);
  });

  it("keeps an archived Category when only the amount changes", async () => {
    const id = await archivedCategory();
    const { data } = await insert(expense({ categoryId: id }));
    await archive(id);

    const { error } = await update(data!.id, { amount: 9999 });
    expect(error).toBeNull();
  });

  it("lets a Partner delete a Transaction", async () => {
    const { data } = await insert(expense());
    const { error } = await attempt(() =>
      ana((tx) => tx.delete(transactions).where(eq(transactions.id, data!.id))),
    );
    expect(error).toBeNull();
    const left = await db.select().from(transactions).where(eq(transactions.id, data!.id));
    expect(left).toEqual([]);
  });
});

describe("the Period of a Transaction", () => {
  beforeEach(() => setOpeningBalance());

  const date = daysAgo(40);

  it("is worked out from the date", async () => {
    const { data } = await insert(income({ date }));
    expect(data?.period).toBe(periodOf(date));
  });

  it.each([1, -1])("can be moved %i Period", async (by) => {
    const period = shiftPeriod(periodOf(date), by);
    const { data, error } = await insert(income({ date, period }));
    expect(error).toBeNull();
    expect(data?.period).toBe(period);
  });

  it.each([2, -2])("cannot be moved %i Periods", async (by) => {
    const { error } = await insert(income({ date, period: shiftPeriod(periodOf(date), by) }));
    expect(error?.message).toMatch(/transaction_period_too_far/);
  });

  it("must be the first day of a month", async () => {
    const { error } = await insert(income({ date, period: date.slice(0, 8) + "15" }));
    expect(error).not.toBeNull();
  });

  it("follows a changed date when none is chosen", async () => {
    const { data } = await insert(income({ date }));
    const later = daysAgo(5);
    const { data: updated } = await update(data!.id, { date: later, period: sql`null` });
    expect(updated?.period).toBe(periodOf(later));
  });

  it("stays where it is set explicitly with the new date", async () => {
    const { data } = await insert(income({ date }));
    const later = daysAgo(5);
    const moved = shiftPeriod(periodOf(later), 1);
    const { data: updated } = await update(data!.id, { date: later, period: moved });
    expect(updated?.period).toBe(moved);
  });

  it("keeps its old Period when that is chosen with the new date", async () => {
    // A later date in the next Period: the old Period is one before its own.
    const first = daysAgo(70);
    const later = shiftPeriod(periodOf(first), 1).slice(0, 8) + "15";
    const { data } = await insert(income({ date: first }));
    const { data: updated, error } = await update(data!.id, { date: later, period: data!.period });
    expect(error).toBeNull();
    expect(updated?.period).toBe(periodOf(first));
  });

  it("cannot be before the Opening balance's Period", async () => {
    const { error } = await insert(
      income({ date: OPENING_DATE, period: shiftPeriod(periodOf(OPENING_DATE), -1) }),
    );
    expect(error?.message).toMatch(/transaction_period_before_opening_balance/);
  });
});

describe("the Opening balance", () => {
  const change = (values: Partial<typeof openingBalance.$inferInsert>) =>
    attempt(() => ana((tx) => tx.update(openingBalance).set(values).where(eq(openingBalance.id, true))));
  const add = (values: typeof openingBalance.$inferInsert) =>
    attempt(() => ana((tx) => tx.insert(openingBalance).values(values)));

  it("can be negative or zero", async () => {
    await setOpeningBalance(OPENING_DATE, -50_000);
    const { error } = await change({ amount: 0 });
    expect(error).toBeNull();
  });

  it("is a single row", async () => {
    await setOpeningBalance();
    const { error } = await add({ amount: 1, date: OPENING_DATE });
    expect(error?.code).toBe("23505");
  });

  it("rejects a future date", async () => {
    const { error } = await add({ amount: 1, date: daysAgo(-1) });
    expect(error?.message).toMatch(/opening_balance_future_date/);
  });

  it("rejects a date later than the earliest Transaction", async () => {
    await setOpeningBalance();
    await insert(expense({ date: daysAgo(30) }));
    const { error } = await change({ date: daysAgo(29) });
    expect(error?.message).toMatch(/opening_balance_after_transactions/);
  });

  it("rejects a date in a later Period than a moved Transaction", async () => {
    await setOpeningBalance();
    const date = daysAgo(40);
    await insert(expense({ date, period: shiftPeriod(periodOf(date), -1) }));
    const { error } = await change({ date });
    expect(error?.message).toMatch(/opening_balance_after_transactions/);
  });

  it("can move up to the earliest Transaction's date", async () => {
    await setOpeningBalance();
    await insert(expense({ date: daysAgo(30) }));
    const { error } = await change({ date: daysAgo(30) });
    expect(error).toBeNull();
  });
});

async function expectedBalance() {
  const [row] = await db.select().from(schema.expectedBalance);
  return row?.amount;
}

describe("totals", () => {
  beforeEach(() => setOpeningBalance());

  const date = daysAgo(40);
  const period = periodOf(date);

  async function totals(of = period) {
    const [row] = await db
      .select({
        income: schema.periodTotals.income,
        expenses: schema.periodTotals.expenses,
        leftover: schema.periodTotals.leftover,
      })
      .from(schema.periodTotals)
      .where(eq(schema.periodTotals.period, of));
    return row ?? null;
  }

  it("counts a refund as a negative Expense in the Leftover", async () => {
    for (const row of [
      income({ date, amount: 1_000_000 }),
      expense({ date, amount: 300_000 }),
      expense({ date, amount: 50_000 }),
      expense({ date, amount: -20_000 }),
    ]) {
      await insert(row);
    }
    expect(await totals()).toEqual({ income: 1_000_000, expenses: 330_000, leftover: 670_000 });
  });

  it("shows a Shortfall as a negative Leftover", async () => {
    await insert(income({ date, amount: 100_000 }));
    await insert(expense({ date, amount: 115_000 }));
    expect((await totals())?.leftover).toBe(-15_000);
  });

  it("counts a moved Transaction in the Period it was moved to", async () => {
    await insert(income({ date, period: shiftPeriod(period, 1) }));
    expect(await totals()).toBeNull();
    expect((await totals(shiftPeriod(period, 1)))?.income).toBe(800_000);
  });

  it("is the Opening balance alone before any Transaction", async () => {
    expect(await expectedBalance()).toBe(100_000);
  });

  it("adds Incomes and takes Expenses from the Opening balance", async () => {
    await insert(income({ amount: 800_000 }));
    await insert(expense({ amount: 700_000 }));
    await insert(expense({ amount: -50_000 }));
    expect(await expectedBalance()).toBe(250_000);
  });

  it("includes a salary moved to the next Period", async () => {
    const day = today();
    await insert(income({ date: day, period: shiftPeriod(periodOf(day), 1) }));
    expect(await expectedBalance()).toBe(900_000);
  });

  it("follows edits and deletes immediately", async () => {
    const { data } = await insert(expense({ amount: 5_000 }));
    await update(data!.id, { amount: 5_500 });
    expect(await expectedBalance()).toBe(94_500);
    await ana((tx) => tx.delete(transactions).where(eq(transactions.id, data!.id)));
    expect(await expectedBalance()).toBe(100_000);
  });
});

describe("totals with Reserves", () => {
  beforeEach(() => setOpeningBalance());

  const date = daysAgo(40);
  const period = periodOf(date);
  let caixinha: string;

  beforeEach(async () => {
    const [row] = await ana((tx) =>
      tx
        .insert(schema.reserves)
        .values({ name: "Caixinha", startingBalance: 10_000_000 })
        .returning({ id: schema.reserves.id }),
    );
    caixinha = row.id;
  });

  const move = (kind: "contribution" | "withdrawal", amount: number, fields: Row = {}): Row => ({
    kind,
    amount,
    date,
    reserveId: caixinha,
    ...fields,
  });

  async function totals() {
    const [row] = await db
      .select({
        income: schema.periodTotals.income,
        expenses: schema.periodTotals.expenses,
        reserves: schema.periodTotals.reserves,
        leftover: schema.periodTotals.leftover,
      })
      .from(schema.periodTotals)
      .where(eq(schema.periodTotals.period, period));
    return row ?? null;
  }

  it("takes net Contributions from the Leftover and shows them as reserves", async () => {
    for (const row of [
      income({ date, amount: 1_000_000 }),
      expense({ date, amount: 600_000 }),
      move("contribution", 150_000),
      move("withdrawal", 30_000),
    ]) {
      await insert(row);
    }
    expect(await totals()).toEqual({
      income: 1_000_000,
      expenses: 600_000,
      reserves: 120_000,
      leftover: 280_000,
    });
  });

  it("lets a Withdrawal cover a Shortfall", async () => {
    await insert(income({ date, amount: 100_000 }));
    await insert(expense({ date, amount: 140_000 }));
    await insert(move("withdrawal", 40_000));
    expect((await totals())?.leftover).toBe(0);
  });

  it("shows no reserves when Contributions and Withdrawals cancel out", async () => {
    await insert(move("withdrawal", 50_000));
    await insert(move("contribution", 50_000));
    expect(await totals()).toEqual({ income: 0, expenses: 0, reserves: 0, leftover: 0 });
  });

  it("takes Contributions from the Expected balance and adds Withdrawals", async () => {
    await insert(income({ amount: 800_000 }));
    await insert(expense({ amount: 650_000 }));
    await insert(move("contribution", 200_000, { date: daysAgo(1) }));
    await insert(move("withdrawal", 50_000, { date: daysAgo(1) }));
    expect(await expectedBalance()).toBe(100_000);
  });

  it("lets a Contribution take the Expected balance below zero", async () => {
    await insert(expense({ amount: 70_000 }));
    const { error } = await insert(move("contribution", 50_000));
    expect(error).toBeNull();
    expect(await expectedBalance()).toBe(-20_000);
  });

  it("leaves both untouched by a Balance adjustment or a Starting balance", async () => {
    await insert(income({ date, amount: 1_000_000 }));
    await ana(async (tx) => {
      await tx.insert(schema.balanceAdjustments).values({
        reserveId: caixinha,
        amount: 3_217,
        date,
        createdBy: sql`null`,
      });
      await tx.insert(schema.reserves).values({ name: "Investimentos", startingBalance: 2_500_000 });
    });
    expect(await totals()).toEqual({
      income: 1_000_000,
      expenses: 0,
      reserves: 0,
      leftover: 1_000_000,
    });
    expect(await expectedBalance()).toBe(1_100_000);
  });
});

describe("the Spender", () => {
  beforeEach(() => setOpeningBalance());

  it("is refused on an Income", async () => {
    const { error } = await insert(income({ spenderId: partnerIds.partnerA }));
    expect(error?.code).toBe("23514");
  });

  it.each([
    ["a Partner", partnerIds.partnerB],
    ["the couple (null)", null],
  ])("can be %s on an Expense", async (_, spender) => {
    const { data, error } = await insert(expense({ spenderId: spender }));
    expect(error).toBeNull();
    expect(data!.spenderId).toBe(spender);
  });

  it.each([
    ["the Recorder for a Variable Category", "Mercado", partnerIds.partnerA],
    ["the couple for a Fixed Category", "Moradia", null],
    ["the couple for the Card bill Category", "Cartão de crédito", null],
  ])("is %s when none is given", async (_, category, expected) => {
    const { data, error } = await insert(expense({ categoryId: await categoryNamed(category) }));
    expect(error).toBeNull();
    expect(data!.spenderId).toBe(expected);
  });

  it("stays empty on an Income when none is given", async () => {
    const { data, error } = await insert(income());
    expect(error).toBeNull();
    expect(data!.spenderId).toBeNull();
  });

  it.each([
    ["a Variable Category", "Farmácia", partnerIds.partnerB],
    ["a Fixed Category", "Contas da casa", null],
    ["the Card bill Category", "Cartão de crédito", null],
  ])("defaults for %s from the Recorder", async (_, category, expected) => {
    const { rows } = await db.execute<{ spender: string | null }>(
      sql`select public.default_spender(${await categoryNamed(category)}::uuid, ${partnerIds.partnerB}::uuid) as spender`,
    );
    expect(rows[0].spender).toBe(expected);
  });
});

describe("Partner avatar colours", () => {
  it("gives each Partner a colour of their own", async () => {
    const data = await db.select({ avatarColor: schema.partners.avatarColor }).from(schema.partners);
    const colors = data.map((p) => p.avatarColor);
    expect(colors).toHaveLength(2);
    expect(colors.every((c) => c === "teal" || c === "amber")).toBe(true);
    expect(new Set(colors).size).toBe(2);
  });
});

describe("spending by Category", () => {
  beforeEach(() => setOpeningBalance());

  const date = daysAgo(40);
  const period = periodOf(date);

  async function spending(of = period) {
    const data = await db
      .select()
      .from(schema.categorySpending)
      .where(eq(schema.categorySpending.period, of));
    return Object.fromEntries(data.map((row) => [row.categoryId, row.amount]));
  }

  it("sums each Category's Expenses in the Period, counting refunds as negative", async () => {
    const lazer = await categoryNamed("Lazer");
    await insert(expense({ date, amount: 90_000 }));
    await insert(expense({ date, amount: 10_000 }));
    await insert(expense({ date, amount: -5_000 }));
    await insert(expense({ date, categoryId: lazer, amount: -20_000 }));
    await insert(income({ date }));
    await insert(expense({ date, period: shiftPeriod(period, 1), amount: 1 }));

    expect(await spending()).toEqual({ [mercado]: 95_000, [lazer]: -20_000 });
    expect(await spending(shiftPeriod(period, 1))).toEqual({ [mercado]: 1 });
  });
});

describe("description suggestions", () => {
  beforeEach(() => setOpeningBalance());

  it("gives each Expense description once, with its latest Category, latest first", async () => {
    const fora = await categoryNamed("Alimentação fora");
    await insert(expense({ date: daysAgo(5), description: "iFood" }));
    await insert(expense({ date: daysAgo(3), description: "iFood", categoryId: fora }));
    await insert(expense({ date: daysAgo(4), description: "Feira" }));
    await insert(expense({ date: daysAgo(1), description: null }));
    await insert(income({ date: daysAgo(1), description: "Salário" }));

    const data = await db
      .select({
        description: schema.descriptionSuggestions.description,
        categoryId: schema.descriptionSuggestions.categoryId,
      })
      .from(schema.descriptionSuggestions);
    expect(data).toEqual([
      { description: "iFood", categoryId: fora },
      { description: "Feira", categoryId: mercado },
    ]);
  });
});
