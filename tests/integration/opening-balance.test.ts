import { eq } from "drizzle-orm";
import { afterAll, beforeEach, describe, expect, it } from "vitest";

import type { PartnerDb } from "@/db/partner";
import { categories } from "@/db/schema";
import { type CalendarDate, today } from "@/lib/dates/dates";
import {
  getExpectedBalance,
  getOpeningBalance,
  setOpeningBalance,
} from "@/lib/opening-balance/opening-balance";
import { createTransaction } from "@/lib/transactions/transactions";

import { db, partnerIds, resetLedger, run } from "./db";

const ana = "partnerA";

function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const noDatabase = new Proxy({} as PartnerDb, {
  get() {
    throw new Error("the database was called");
  },
});

beforeEach(resetLedger);
afterAll(resetLedger);

describe("the Opening balance", () => {
  it("is missing at first", async () => {
    expect(await run(ana, getOpeningBalance)).toBeNull();
    expect(await run(ana, getExpectedBalance)).toBeNull();
  });

  it("is set from the amount as typed", async () => {
    expect(
      await run(ana, setOpeningBalance, { amount: "4.500,00", negative: false, date: daysAgo(10) }),
    ).toEqual({ ok: true });
    expect(await run(ana, getOpeningBalance)).toEqual({ amount: 450_000, date: daysAgo(10) });
  });

  it("can be negative or zero", async () => {
    await run(ana, setOpeningBalance, { amount: "150", negative: true, date: daysAgo(10) });
    expect((await run(ana, getOpeningBalance))?.amount).toBe(-15_000);
    await run(ana, setOpeningBalance, { amount: "0", negative: false, date: daysAgo(10) });
    expect((await run(ana, getOpeningBalance))?.amount).toBe(0);
  });

  it("can be changed later", async () => {
    await run(ana, setOpeningBalance, { amount: "100", negative: false, date: daysAgo(10) });
    await run(ana, setOpeningBalance, { amount: "200", negative: false, date: daysAgo(20) });
    expect(await run(ana, getOpeningBalance)).toEqual({ amount: 20_000, date: daysAgo(20) });
  });

  it.each([
    [{ amount: "", negative: false, date: daysAgo(1) }, "amount", "Campo obrigatório."],
    [{ amount: "x", negative: false, date: daysAgo(1) }, "amount", "Valor inválido."],
    [{ amount: "1", negative: false, date: "" }, "date", "Campo obrigatório."],
    [{ amount: "1", negative: false, date: daysAgo(-1) }, "date", "A data não pode ser depois de hoje."],
  ])("rejects %j before reaching the database", async (input, field, error) => {
    expect(await setOpeningBalance(noDatabase, input)).toEqual({ ok: false, field, error });
  });

  it("rejects a date after the earliest Transaction", async () => {
    await run(ana, setOpeningBalance, { amount: "100", negative: false, date: daysAgo(30) });
    await run(ana, createTransaction, {
      kind: "income",
      amount: "10",
      date: daysAgo(20),
      earnerId: partnerIds.partnerA,
    });
    expect(
      await run(ana, setOpeningBalance, { amount: "100", negative: false, date: daysAgo(19) }),
    ).toEqual({
      ok: false,
      field: "date",
      error: "Já há transações antes dessa data. O saldo inicial precisa ser de antes delas.",
    });
  });
});

describe("the Expected balance", () => {
  it("is the Opening balance plus Incomes minus Expenses", async () => {
    await run(ana, setOpeningBalance, { amount: "1.000,00", negative: false, date: daysAgo(30) });
    const [{ id: mercado }] = await db
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.name, "Mercado"));
    await run(ana, createTransaction, {
      kind: "income",
      amount: "8.000,00",
      date: daysAgo(5),
      earnerId: partnerIds.partnerB,
    });
    await run(ana, createTransaction, {
      kind: "expense",
      amount: "6.500,00",
      date: daysAgo(4),
      categoryId: mercado,
    });
    expect(await run(ana, getExpectedBalance)).toBe(250_000);
  });
});
