import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { type CalendarDate, type Period, periodOf, shiftPeriod, today } from "@/lib/dates/dates";
import { setOpeningBalance } from "@/lib/opening-balance/opening-balance";
import {
  copyChoices,
  copyFromPrevious,
  createPlannedItem,
  deletePlannedItem,
  link,
  linkCandidates,
  listPlan,
} from "@/lib/plan/plan";
import { createReserve } from "@/lib/reserves/reserves";
import { createTransaction } from "@/lib/transactions/transactions";

import { resetLedger, signedInClient } from "./clients";

let db: SupabaseClient;
let moradia: string;

function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const period = (by = 0): Period => shiftPeriod(periodOf(today()), by);
const tenth = (p: Period): CalendarDate => `${p.slice(0, 8)}10`;

beforeAll(async () => {
  db = await signedInClient("partnerA");
  const { data } = await db.from("categories").select("id").eq("name", "Moradia").single();
  moradia = data!.id;
});
beforeEach(resetLedger);
afterAll(resetLedger);

async function opened() {
  const result = await setOpeningBalance(db, { amount: "0", negative: false, date: daysAgo(90) });
  if (!result.ok) throw new Error(result.error);
}

async function caixinha() {
  const result = await createReserve(db, { name: "Caixinha", color: "green", icon: "piggy-bank" });
  if (!result.ok) throw new Error(result.error);
  return result.reserve.id;
}

describe("createPlannedItem", () => {
  it("adds an item, and explains each refusal in pt-BR", async () => {
    expect(
      await createPlannedItem(db, period(), {
        kind: "bill",
        name: "Aluguel",
        amount: "2.000,00",
        date: tenth(period()),
        categoryId: moradia,
      }),
    ).toEqual({ ok: false, error: "Informe o saldo inicial antes de planejar." });

    await opened();
    const reserveId = await caixinha();
    const contribution = {
      kind: "contribution" as const,
      amount: "1.000,00",
      date: tenth(period()),
      reserveId,
    };
    expect(await createPlannedItem(db, period(), contribution)).toMatchObject({ ok: true });
    expect(await createPlannedItem(db, period(), contribution)).toEqual({
      ok: false,
      error: "Este plano já tem um aporte para essa reserva.",
      field: "reserveId",
    });
    expect(await createPlannedItem(db, period(-1), contribution)).toEqual({
      ok: false,
      error: "Só dá para mudar o plano do período atual e do próximo.",
    });
    expect(
      await createPlannedItem(db, period(), { ...contribution, date: tenth(period(2)) }),
    ).toEqual({
      ok: false,
      error: "Escolha uma data no período do plano ou em um dos vizinhos.",
      field: "date",
    });
    expect(
      await createPlannedItem(db, period(), { kind: "income", amount: "0", date: tenth(period()) }),
    ).toEqual({ ok: false, error: "Informe um valor maior que zero.", field: "amount" });
  });
});

describe("link", () => {
  it("links a candidate, and refuses one already taken", async () => {
    await opened();
    const created = await createPlannedItem(db, period(), {
      kind: "bill",
      name: "Aluguel",
      amount: "2.000,00",
      date: tenth(period()),
      categoryId: moradia,
    });
    if (!created.ok) throw new Error(created.error);
    const [item] = await listPlan(db, period());
    const recorded = await createTransaction(db, {
      kind: "expense",
      amount: "2.100,00",
      date: today(),
      categoryId: moradia,
    });
    if (!recorded.ok) throw new Error(recorded.error);

    expect((await linkCandidates(db, item)).map((t) => t.id)).toEqual([recorded.id]);
    expect(await link(db, item.id, recorded.id)).toEqual({ ok: true });
    expect((await listPlan(db, period()))[0].link).toEqual({
      transactionId: recorded.id,
      amount: 210_000,
    });
    expect(await linkCandidates(db, item)).toEqual([]);
    expect(await link(db, item.id, recorded.id)).toEqual({
      ok: false,
      error: "Essa transação ou esse item já foi vinculado. Atualize a página.",
    });
  });
});

describe("recording a Planned item", () => {
  it("says the item is gone when it was deleted meanwhile, and still records without the link", async () => {
    await opened();
    const created = await createPlannedItem(db, period(), {
      kind: "bill",
      name: "Luz",
      amount: "300,00",
      date: tenth(period()),
      categoryId: moradia,
    });
    if (!created.ok) throw new Error(created.error);
    await deletePlannedItem(db, created.id);

    const values = { kind: "expense" as const, amount: "290,00", date: today(), categoryId: moradia };
    expect(await createTransaction(db, { ...values, plannedItemId: created.id })).toEqual({
      ok: false,
      error: "Esse item do plano não existe mais. Salve de novo para lançar a transação sem vínculo.",
      field: "plannedItemId",
    });
    expect(await createTransaction(db, values)).toMatchObject({ ok: true });
  });
});

describe("copyFromPrevious", () => {
  it("copies chosen items with their dates moved, and refuses copying one twice", async () => {
    await opened();
    const created = await createPlannedItem(db, period(), {
      kind: "bill",
      name: "Aluguel",
      amount: "2.000,00",
      date: tenth(period()),
      categoryId: moradia,
    });
    if (!created.ok) throw new Error(created.error);

    const [choice] = await copyChoices(db, period(1));
    expect(choice).toMatchObject({ state: "available", preselected: true, archived: null });
    expect(await copyFromPrevious(db, period(1), [])).toEqual({
      ok: false,
      error: "Escolha ao menos um item.",
    });
    expect(await copyFromPrevious(db, period(1), [{ sourceId: created.id }])).toEqual({
      ok: true,
      count: 1,
    });
    const [copy] = await listPlan(db, period(1));
    expect(copy).toMatchObject({ name: "Aluguel", date: tenth(period(1)), copiedFrom: created.id });
    expect(copy.link).toBeNull();

    expect((await copyChoices(db, period(1)))[0]).toMatchObject({
      state: "copied",
      preselected: false,
    });
    expect(await copyFromPrevious(db, period(1), [{ sourceId: created.id }])).toEqual({
      ok: false,
      error: "Algum desses itens já foi copiado. Atualize a lista.",
    });
  });
});
