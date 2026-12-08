import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { type CalendarDate, today } from "@/lib/dates/dates";
import {
  getExpectedBalance,
  getOpeningBalance,
  setOpeningBalance,
} from "@/lib/opening-balance/opening-balance";
import { createTransaction } from "@/lib/transactions/transactions";

import { partnerIds, resetLedger, signedInClient } from "./clients";

let db: SupabaseClient;

function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const noDatabase = new Proxy({} as SupabaseClient, {
  get() {
    throw new Error("the database was called");
  },
});

beforeAll(async () => {
  db = await signedInClient("partnerA");
});
beforeEach(resetLedger);
afterAll(resetLedger);

describe("the Opening balance", () => {
  it("is missing at first", async () => {
    expect(await getOpeningBalance(db)).toBeNull();
    expect(await getExpectedBalance(db)).toBeNull();
  });

  it("is set from the amount as typed", async () => {
    expect(
      await setOpeningBalance(db, { amount: "4.500,00", negative: false, date: daysAgo(10) }),
    ).toEqual({ ok: true });
    expect(await getOpeningBalance(db)).toEqual({ amount: 450_000, date: daysAgo(10) });
  });

  it("can be negative or zero", async () => {
    await setOpeningBalance(db, { amount: "150", negative: true, date: daysAgo(10) });
    expect((await getOpeningBalance(db))?.amount).toBe(-15_000);
    await setOpeningBalance(db, { amount: "0", negative: false, date: daysAgo(10) });
    expect((await getOpeningBalance(db))?.amount).toBe(0);
  });

  it("can be changed later", async () => {
    await setOpeningBalance(db, { amount: "100", negative: false, date: daysAgo(10) });
    await setOpeningBalance(db, { amount: "200", negative: false, date: daysAgo(20) });
    expect(await getOpeningBalance(db)).toEqual({ amount: 20_000, date: daysAgo(20) });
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
    await setOpeningBalance(db, { amount: "100", negative: false, date: daysAgo(30) });
    await createTransaction(db, {
      kind: "income",
      amount: "10",
      date: daysAgo(20),
      earnerId: partnerIds.partnerA,
    });
    expect(
      await setOpeningBalance(db, { amount: "100", negative: false, date: daysAgo(19) }),
    ).toEqual({
      ok: false,
      field: "date",
      error: "Já há transações antes dessa data. O saldo inicial precisa ser de antes delas.",
    });
  });

  it("fails politely for someone who isn't a Partner", async () => {
    const stranger = await signedInClient("stranger");
    expect(
      await setOpeningBalance(stranger, { amount: "1", negative: false, date: daysAgo(1) }),
    ).toEqual({ ok: false, error: "Algo deu errado. Tente novamente." });
  });
});

describe("the Expected balance", () => {
  it("is the Opening balance plus Incomes minus Expenses", async () => {
    await setOpeningBalance(db, { amount: "1.000,00", negative: false, date: daysAgo(30) });
    const mercado = (
      await db.from("categories").select("id").eq("name", "Mercado").single()
    ).data!.id;
    await createTransaction(db, {
      kind: "income",
      amount: "8.000,00",
      date: daysAgo(5),
      earnerId: partnerIds.partnerB,
    });
    await createTransaction(db, {
      kind: "expense",
      amount: "6.500,00",
      date: daysAgo(4),
      categoryId: mercado,
    });
    expect(await getExpectedBalance(db)).toBe(250_000);
  });
});
