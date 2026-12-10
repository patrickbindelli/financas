import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import type { PartnerDb } from "@/db/partner";
import * as schema from "@/db/schema";
import { type CalendarDate, today } from "@/lib/dates/dates";

import { asPartner, attempt, db, partnerIds, resetLedger } from "./db";

const { reserves, transactions, balanceAdjustments } = schema;

let mercado: string;

/** A date `n` days before today in São Paulo. */
function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const OPENING_DATE = daysAgo(90);

/**
 * Runs a write acting for Ana, as a request of hers would: the first row it
 * returns, or the database's refusal.
 */
async function write<T>(fn: (tx: PartnerDb) => Promise<T[]>) {
  const { data, error } = await attempt(() => asPartner("partnerA", fn));
  return { data: data?.[0], error };
}

beforeAll(async () => {
  const [row] = await db
    .select({ id: schema.categories.id })
    .from(schema.categories)
    .where(eq(schema.categories.name, "Mercado"));
  mercado = row.id;
});
beforeEach(resetLedger);
afterAll(resetLedger);

async function setOpeningBalance(date = OPENING_DATE) {
  await asPartner("partnerA", (tx) => tx.insert(schema.openingBalance).values({ amount: 100_000, date }));
}

type ReserveRow = Partial<typeof reserves.$inferInsert>;

function createReserve(fields: ReserveRow = {}) {
  return write((tx) =>
    tx
      .insert(reserves)
      .values({ name: "Caixinha", color: "green", icon: "piggy-bank", ...fields })
      .returning(),
  );
}

function updateReserve(id: string, values: ReserveRow) {
  return write((tx) => tx.update(reserves).set(values).where(eq(reserves.id, id)).returning());
}

/** Creates a Reserve and returns its id, failing the test if it can't. */
async function reserve(fields: ReserveRow = {}) {
  const { data, error } = await createReserve(fields);
  if (error) throw new Error(error.message);
  return data!.id;
}

describe("Reserve rules held by the database", () => {
  it("refuses a Reserve while there is no Opening balance", async () => {
    const { error } = await createReserve();
    expect(error?.message).toMatch(/opening_balance_missing/);
  });

  describe("with an Opening balance", () => {
    beforeEach(() => setOpeningBalance());

    it("starts with a Starting balance of zero", async () => {
      const { data, error } = await createReserve();
      expect(error).toBeNull();
      expect(data?.startingBalance).toBe(0);
    });

    it("refuses a negative Starting balance", async () => {
      const { error } = await createReserve({ startingBalance: -1 });
      expect(error?.code).toBe("23514");
    });

    it("refuses an empty name", async () => {
      const { error } = await createReserve({ name: "  " });
      expect(error?.code).toBe("23514");
    });

    it("stores names without surrounding spaces", async () => {
      const { data } = await createReserve({ name: "  Viagem " });
      expect(data?.name).toBe("Viagem");
    });

    it("refuses a second active Reserve with the same name, ignoring case and spaces", async () => {
      await reserve();
      const { error } = await createReserve({ name: " caixinha " });
      expect(error?.code).toBe("23505");
    });

    it("refuses creating a Reserve already archived", async () => {
      const { error } = await createReserve({
        startingBalance: 50_000,
        archivedAt: new Date().toISOString(),
      });
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("allows reusing the name of an archived Reserve", async () => {
      const id = await reserve();
      await updateReserve(id, { archivedAt: new Date().toISOString() });
      const { error } = await createReserve();
      expect(error).toBeNull();
    });
  });
});

type TransactionRow = Partial<typeof transactions.$inferInsert>;

const move = (
  kind: "contribution" | "withdrawal",
  reserveId: string | null,
  fields: TransactionRow = {},
): TransactionRow => ({
  kind,
  amount: 50_000,
  date: daysAgo(1),
  reserveId,
  ...fields,
});

function insertTransaction(row: TransactionRow) {
  return write((tx) =>
    tx
      .insert(transactions)
      .values({ period: sql`null`, createdBy: sql`null`, ...row } as typeof transactions.$inferInsert)
      .returning(),
  );
}

function updateTransaction(id: string, values: TransactionRow) {
  return write((tx) => tx.update(transactions).set(values).where(eq(transactions.id, id)).returning());
}

function deleteTransaction(id: string) {
  return write((tx) => tx.delete(transactions).where(eq(transactions.id, id)).returning());
}

describe("the Contribution and Withdrawal shape", () => {
  let caixinha: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve({ startingBalance: 100_000 });
  });

  it.each(["contribution", "withdrawal"] as const)("accepts a %s with a Reserve", async (kind) => {
    const { data, error } = await insertTransaction(move(kind, caixinha));
    expect(error).toBeNull();
    expect(data?.spenderId).toBeNull();
  });

  it.each(["contribution", "withdrawal"] as const)("refuses a %s without a Reserve", async (kind) => {
    const { error } = await insertTransaction(move(kind, null));
    expect(error?.message).toMatch(/transactions_reserve_shape/);
  });

  it.each([
    ["is zero", (): TransactionRow => ({ amount: 0 })],
    ["is negative", (): TransactionRow => ({ amount: -100 })],
    ["has a Category", (): TransactionRow => ({ categoryId: mercado })],
    ["has an Earner", (): TransactionRow => ({ earnerId: partnerIds.partnerA })],
    ["has a Spender", (): TransactionRow => ({ spenderId: partnerIds.partnerA })],
  ])("refuses a Contribution or Withdrawal that %s", async (_, fields) => {
    for (const kind of ["contribution", "withdrawal"] as const) {
      const { error } = await insertTransaction(move(kind, caixinha, fields()));
      expect(error?.code, kind).toBe("23514");
    }
  });

  it.each([
    ["an Income", (): TransactionRow => ({ kind: "income", earnerId: partnerIds.partnerA })],
    ["an Expense", (): TransactionRow => ({ kind: "expense", categoryId: mercado })],
  ])("refuses a Reserve on %s", async (_, row) => {
    const { error } = await insertTransaction({
      amount: 1000,
      date: daysAgo(1),
      reserveId: caixinha,
      ...row(),
    });
    expect(error?.code).toBe("23514");
  });
});

function archiveReserve(id: string) {
  return updateReserve(id, { archivedAt: new Date().toISOString() });
}

describe("archived Reserves", () => {
  let viagem: string;
  let contribution: string;
  let withdrawal: string;
  beforeEach(async () => {
    await setOpeningBalance();
    viagem = await reserve({ name: "Viagem" });
    const { data } = await insertTransaction(move("contribution", viagem, { amount: 30_000 }));
    contribution = data!.id;
    const { data: out } = await insertTransaction(move("withdrawal", viagem, { amount: 30_000 }));
    withdrawal = out!.id;
  });

  it("can be archived once empty", async () => {
    const { error } = await archiveReserve(viagem);
    expect(error).toBeNull();
  });

  it("refuses archiving a Reserve that still holds money", async () => {
    await insertTransaction(move("contribution", viagem, { amount: 5_000 }));
    const { error } = await archiveReserve(viagem);
    expect(error?.message).toMatch(/reserve_not_empty/);
  });

  it("refuses archiving a Reserve whose Starting balance is not zero", async () => {
    const investimentos = await reserve({ name: "Investimentos", startingBalance: 1 });
    const { error } = await archiveReserve(investimentos);
    expect(error?.message).toMatch(/reserve_not_empty/);
  });

  describe("once archived", () => {
    beforeEach(async () => {
      const { error } = await archiveReserve(viagem);
      if (error) throw new Error(error.message);
    });

    it.each(["contribution", "withdrawal"] as const)("refuses a new %s", async (kind) => {
      const { error } = await insertTransaction(move(kind, viagem));
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("refuses moving a Contribution into it", async () => {
      const caixinha = await reserve();
      const { data } = await insertTransaction(move("contribution", caixinha));
      const { error } = await updateTransaction(data!.id, { reserveId: viagem });
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("refuses changing the amount of its Contribution", async () => {
      const { error } = await updateTransaction(contribution, { amount: 30_001 });
      expect(error?.message).toMatch(/reserve_archived/);
    });

    it("lets a Partner change only the description of its Contribution", async () => {
      const { data, error } = await updateTransaction(contribution, { description: "Passagens" });
      expect(error).toBeNull();
      expect(data?.reserveId).toBe(viagem);
    });

    // Each of these would leave money in the archived Reserve, or take it out.
    it.each([
      ["deleting its Withdrawal", () => deleteTransaction(withdrawal)],
      ["deleting its Contribution", () => deleteTransaction(contribution)],
      [
        "turning its Withdrawal into an Expense",
        () => updateTransaction(withdrawal, { kind: "expense", reserveId: null, categoryId: mercado }),
      ],
      [
        "moving its Withdrawal to another Reserve",
        async () => {
          const caixinha = await reserve({ startingBalance: 100_000 });
          return updateTransaction(withdrawal, { reserveId: caixinha });
        },
      ],
    ])("refuses %s", async (_, change) => {
      const { error } = await change();
      expect(error?.message).toMatch(/reserve_archived/);
      expect(await balanceOf(viagem)).toBe(0);
    });

    it("refuses changing its Starting balance", async () => {
      const { error } = await updateReserve(viagem, { startingBalance: 50_000 });
      expect(error?.message).toMatch(/reserve_archived/);
      expect(await balanceOf(viagem)).toBe(0);
    });

    it("lets a Partner rename it", async () => {
      const { error } = await updateReserve(viagem, { name: "Viagem 2026" });
      expect(error).toBeNull();
    });

    it("lets a Partner change only the date of its Withdrawal", async () => {
      const { error } = await updateTransaction(withdrawal, { date: daysAgo(2) });
      expect(error).toBeNull();
    });

    it("can be restored", async () => {
      const { error } = await updateReserve(viagem, { archivedAt: null });
      expect(error).toBeNull();
    });
  });
});

type AdjustmentRow = Partial<typeof balanceAdjustments.$inferInsert>;

function insertAdjustment(reserveId: string, fields: AdjustmentRow = {}) {
  return write((tx) =>
    tx
      .insert(balanceAdjustments)
      .values({ reserveId, amount: 3_217, date: daysAgo(1), createdBy: sql`null`, ...fields })
      .returning(),
  );
}

function updateAdjustment(id: string, values: AdjustmentRow) {
  return write((tx) =>
    tx.update(balanceAdjustments).set(values).where(eq(balanceAdjustments.id, id)).returning(),
  );
}

function deleteAdjustment(id: string) {
  return write((tx) =>
    tx.delete(balanceAdjustments).where(eq(balanceAdjustments.id, id)).returning(),
  );
}

async function balanceOf(id: string) {
  const [row] = await db
    .select()
    .from(schema.reserveBalances)
    .where(eq(schema.reserveBalances.reserveId, id));
  return row.balance;
}

describe("recording a Balance adjustment from the real balance", () => {
  let investimentos: string;
  beforeEach(async () => {
    await setOpeningBalance();
    investimentos = await reserve({ name: "Investimentos", startingBalance: 1_040_000 });
  });

  const record = (realBalance: number, onDate = daysAgo(1)) =>
    write(async (tx) => {
      const { rows } = (await tx.execute(
        sql`select public.record_balance_adjustment(${investimentos}::uuid, ${realBalance}::bigint, ${onDate}::date) as id`,
      )) as unknown as { rows: { id: string }[] };
      return rows;
    });

  it("stores the difference from the balance at the moment it is saved", async () => {
    await insertTransaction(move("withdrawal", investimentos, { amount: 20_000 }));
    const { data, error } = await record(1_043_217);
    expect(error).toBeNull();
    const [stored] = await db
      .select({ amount: balanceAdjustments.amount })
      .from(balanceAdjustments)
      .where(eq(balanceAdjustments.id, data!.id));
    expect(stored?.amount).toBe(1_043_217 - 1_020_000);
    expect(await balanceOf(investimentos)).toBe(1_043_217);
  });

  it("saves nothing when the real balance is the current one", async () => {
    const { error } = await record(1_040_000);
    expect(error?.message).toMatch(/adjustment_unchanged/);
    const data = await db.select({ id: balanceAdjustments.id }).from(balanceAdjustments);
    expect(data).toEqual([]);
  });

  it("follows the adjustment date rules", async () => {
    const { error } = await record(1, daysAgo(-1));
    expect(error?.message).toMatch(/transaction_future_date/);
  });
});

describe("Balance adjustments", () => {
  let investimentos: string;
  beforeEach(async () => {
    await setOpeningBalance();
    investimentos = await reserve({ name: "Investimentos", startingBalance: 1_040_000 });
  });

  it("changes the Reserve's balance and records who made it", async () => {
    const { data, error } = await insertAdjustment(investimentos);
    expect(error).toBeNull();
    expect(data?.createdBy).toBe(partnerIds.partnerA);
    expect(await balanceOf(investimentos)).toBe(1_043_217);
  });

  it("is a balance of every movement", async () => {
    await insertTransaction(move("contribution", investimentos, { amount: 50_000 }));
    await insertTransaction(move("contribution", investimentos, { amount: 30_000 }));
    await insertTransaction(move("withdrawal", investimentos, { amount: 20_000 }));
    await insertAdjustment(investimentos, { amount: 1_240 });
    expect(await balanceOf(investimentos)).toBe(1_040_000 + 50_000 + 30_000 - 20_000 + 1_240);
  });

  it("refuses an adjustment of zero", async () => {
    const { error } = await insertAdjustment(investimentos, { amount: 0 });
    expect(error?.code).toBe("23514");
  });

  it("refuses a future date", async () => {
    const { error } = await insertAdjustment(investimentos, { date: daysAgo(-1) });
    expect(error?.message).toMatch(/transaction_future_date/);
  });

  it("refuses a date before the Opening balance", async () => {
    const { error } = await insertAdjustment(investimentos, { date: daysAgo(91) });
    expect(error?.message).toMatch(/transaction_before_opening_balance/);
  });

  it("accepts the Opening balance date", async () => {
    const { error } = await insertAdjustment(investimentos, { date: OPENING_DATE });
    expect(error).toBeNull();
  });

  it("can be edited and deleted", async () => {
    const { data } = await insertAdjustment(investimentos);
    await updateAdjustment(data!.id, { amount: 2_317 });
    expect(await balanceOf(investimentos)).toBe(1_042_317);
    const { error } = await deleteAdjustment(data!.id);
    expect(error).toBeNull();
    expect(await balanceOf(investimentos)).toBe(1_040_000);
  });

  it("keeps the Opening balance from moving past the earliest adjustment", async () => {
    await insertAdjustment(investimentos, { date: daysAgo(30) });
    const { error } = await write((tx) =>
      tx
        .update(schema.openingBalance)
        .set({ date: daysAgo(29) })
        .where(eq(schema.openingBalance.id, true))
        .returning(),
    );
    expect(error?.message).toMatch(/opening_balance_after_adjustments/);
  });

  it("refuses any adjustment write on an archived Reserve", async () => {
    const viagem = await reserve({ name: "Viagem" });
    const { data } = await insertAdjustment(viagem, { amount: 1_000 });
    await insertAdjustment(viagem, { amount: -1_000 });
    await archiveReserve(viagem);

    const inserted = await insertAdjustment(viagem);
    expect(inserted.error?.message).toMatch(/reserve_archived/);
    const updated = await updateAdjustment(data!.id, { date: daysAgo(2) });
    expect(updated.error?.message).toMatch(/reserve_archived/);
    const deleted = await deleteAdjustment(data!.id);
    expect(deleted.error?.message).toMatch(/reserve_archived/);
  });
});

describe("a Reserve's balance never goes below zero", () => {
  let caixinha: string;
  beforeEach(async () => {
    await setOpeningBalance();
    caixinha = await reserve();
  });

  async function holding(amount: number) {
    await insertTransaction(move("contribution", caixinha, { amount }));
  }

  it("refuses withdrawing more than it holds", async () => {
    await holding(30_000);
    const { error } = await insertTransaction(move("withdrawal", caixinha, { amount: 30_001 }));
    expect(error?.message).toMatch(/reserve_negative_balance/);
    expect(await balanceOf(caixinha)).toBe(30_000);
  });

  it("lets a Partner withdraw everything", async () => {
    await holding(30_000);
    const { error } = await insertTransaction(move("withdrawal", caixinha, { amount: 30_000 }));
    expect(error).toBeNull();
    expect(await balanceOf(caixinha)).toBe(0);
  });

  it("refuses raising a Withdrawal past what it holds", async () => {
    await holding(30_000);
    const { data } = await insertTransaction(move("withdrawal", caixinha, { amount: 10_000 }));
    const { error } = await updateTransaction(data!.id, { amount: 30_001 });
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });

  describe("with a Contribution that was partly spent", () => {
    let contribution: string;
    beforeEach(async () => {
      const { data } = await insertTransaction(move("contribution", caixinha, { amount: 50_000 }));
      contribution = data!.id;
      await insertTransaction(move("withdrawal", caixinha, { amount: 20_000 }));
    });

    it("refuses deleting the Contribution", async () => {
      const { error } = await deleteTransaction(contribution);
      expect(error?.message).toMatch(/reserve_negative_balance/);
      const data = await db
        .select({ amount: transactions.amount })
        .from(transactions)
        .where(eq(transactions.id, contribution));
      expect(data).toEqual([{ amount: 50_000 }]);
    });

    it("refuses moving the Contribution to another Reserve", async () => {
      const viagem = await reserve({ name: "Viagem" });
      const { error } = await updateTransaction(contribution, { reserveId: viagem });
      expect(error?.message).toMatch(/reserve_negative_balance/);
    });
  });

  it("accepts a backdated Withdrawal, since only the current balance counts", async () => {
    await insertTransaction(move("contribution", caixinha, { amount: 50_000, date: daysAgo(3) }));
    const { error } = await insertTransaction(
      move("withdrawal", caixinha, { amount: 40_000, date: daysAgo(8) }),
    );
    expect(error).toBeNull();
  });

  it("refuses a downward adjustment past what it holds", async () => {
    await holding(30_000);
    const { error } = await insertAdjustment(caixinha, { amount: -30_001 });
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });

  it("refuses deleting an upward adjustment that was withdrawn", async () => {
    const { data } = await insertAdjustment(caixinha, { amount: 10_000 });
    await insertTransaction(move("withdrawal", caixinha, { amount: 10_000 }));
    const { error } = await deleteAdjustment(data!.id);
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });

  it("refuses lowering the Starting balance past what was withdrawn", async () => {
    await updateReserve(caixinha, { startingBalance: 10_000 });
    await insertTransaction(move("withdrawal", caixinha, { amount: 6_000 }));
    const { error } = await updateReserve(caixinha, { startingBalance: 5_999 });
    expect(error?.message).toMatch(/reserve_negative_balance/);
  });
});
