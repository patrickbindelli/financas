import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { categories } from "@/db/schema";
import { type CalendarDate, type Period, periodOf, shiftPeriod, today } from "@/lib/dates/dates";
import { setOpeningBalance } from "@/lib/opening-balance/opening-balance";
import {
  copyChoices,
  copyFromPrevious,
  createBudget,
  createPlannedItem,
  deletePlannedItem,
  link,
  linkCandidates,
  listBudgets,
  listPlan,
} from "@/lib/plan/plan";
import { createReserve } from "@/lib/reserves/reserves";
import { createTransaction } from "@/lib/transactions/transactions";

import { db, resetLedger, run } from "./db";

const ana = "partnerA";
let moradia: string;
let mercado: string;

function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const period = (by = 0): Period => shiftPeriod(periodOf(today()), by);
const tenth = (p: Period): CalendarDate => `${p.slice(0, 8)}10`;

beforeAll(async () => {
  const [row] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, "Moradia"));
  moradia = row.id;
  const [other] = await db
    .select({ id: categories.id })
    .from(categories)
    .where(eq(categories.name, "Mercado"));
  mercado = other.id;
});
beforeEach(resetLedger);
afterAll(resetLedger);

async function opened() {
  const result = await run(ana, setOpeningBalance, { amount: "0", negative: false, date: daysAgo(90) });
  if (!result.ok) throw new Error(result.error);
}

async function caixinha() {
  const result = await run(ana, createReserve, { name: "Caixinha", color: "green", icon: "piggy-bank" });
  if (!result.ok) throw new Error(result.error);
  return result.reserve.id;
}

describe("createPlannedItem", () => {
  it("adds an item, and explains each refusal in pt-BR", async () => {
    expect(
      await run(ana, createPlannedItem, period(), {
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
    expect(await run(ana, createPlannedItem, period(), contribution)).toMatchObject({ ok: true });
    expect(await run(ana, createPlannedItem, period(), contribution)).toEqual({
      ok: false,
      error: "Este plano já tem um aporte para essa reserva.",
      field: "reserveId",
    });
    expect(await run(ana, createPlannedItem, period(-1), contribution)).toEqual({
      ok: false,
      error: "Só dá para mudar o plano do período atual e do próximo.",
    });
    expect(
      await run(ana, createPlannedItem, period(), { ...contribution, date: tenth(period(2)) }),
    ).toEqual({
      ok: false,
      error: "Escolha uma data no período do plano ou em um dos vizinhos.",
      field: "date",
    });
    expect(
      await run(ana, createPlannedItem, period(), { kind: "income", amount: "0", date: tenth(period()) }),
    ).toEqual({ ok: false, error: "Informe um valor maior que zero.", field: "amount" });
  });
});

describe("link", () => {
  it("links a candidate, and refuses one already taken", async () => {
    await opened();
    const created = await run(ana, createPlannedItem, period(), {
      kind: "bill",
      name: "Aluguel",
      amount: "2.000,00",
      date: tenth(period()),
      categoryId: moradia,
    });
    if (!created.ok) throw new Error(created.error);
    const [item] = await run(ana, listPlan, period());
    const recorded = await run(ana, createTransaction, {
      kind: "expense",
      amount: "2.100,00",
      date: today(),
      categoryId: moradia,
    });
    if (!recorded.ok) throw new Error(recorded.error);

    expect((await run(ana, linkCandidates, item)).map((t) => t.id)).toEqual([recorded.id]);
    expect(await run(ana, link, item.id, recorded.id)).toEqual({ ok: true });
    expect((await run(ana, listPlan, period()))[0].link).toEqual({
      transactionId: recorded.id,
      amount: 210_000,
    });
    expect(await run(ana, linkCandidates, item)).toEqual([]);
    expect(await run(ana, link, item.id, recorded.id)).toEqual({
      ok: false,
      error: "Essa transação ou esse item já foi vinculado. Atualize a página.",
    });
  });
});

describe("recording a Planned item", () => {
  it("says the item is gone when it was deleted meanwhile, and still records without the link", async () => {
    await opened();
    const created = await run(ana, createPlannedItem, period(), {
      kind: "bill",
      name: "Luz",
      amount: "300,00",
      date: tenth(period()),
      categoryId: moradia,
    });
    if (!created.ok) throw new Error(created.error);
    await run(ana, deletePlannedItem, created.id);

    const values = { kind: "expense" as const, amount: "290,00", date: today(), categoryId: moradia };
    expect(await run(ana, createTransaction, { ...values, plannedItemId: created.id })).toEqual({
      ok: false,
      error: "Esse item do plano não existe mais. Salve de novo para lançar a transação sem vínculo.",
      field: "plannedItemId",
    });
    expect(await run(ana, createTransaction, values)).toMatchObject({ ok: true });
  });
});

describe("copyFromPrevious", () => {
  it("copies chosen items and Budgets together, and refuses copying one twice", async () => {
    await opened();
    const created = await run(ana, createPlannedItem, period(), {
      kind: "bill",
      name: "Aluguel",
      amount: "2.000,00",
      date: tenth(period()),
      categoryId: moradia,
    });
    if (!created.ok) throw new Error(created.error);
    const budget = await run(ana, createBudget, period(), { categoryId: mercado, amount: "800,00" });
    if (!budget.ok) throw new Error(budget.error);

    const choices = await run(ana, copyChoices, period(1));
    expect(choices).toMatchObject([
      { type: "item", state: "available", preselected: true, archived: null },
      { type: "budget", state: "available", preselected: true, archived: null },
    ]);
    expect(await run(ana, copyFromPrevious, period(1), [])).toEqual({
      ok: false,
      error: "Escolha ao menos um item.",
    });
    expect(
      await run(ana, copyFromPrevious, period(1), [
        { sourceId: created.id },
        { sourceId: budget.id },
      ]),
    ).toEqual({ ok: true, count: 2 });
    const [copy] = await run(ana, listPlan, period(1));
    expect(copy).toMatchObject({ name: "Aluguel", date: tenth(period(1)), copiedFrom: created.id });
    expect(copy.link).toBeNull();
    expect(await run(ana, listBudgets, period(1))).toMatchObject([
      { categoryId: mercado, amount: 80_000, copiedFrom: budget.id },
    ]);

    expect(await run(ana, copyChoices, period(1))).toMatchObject([
      { state: "copied", preselected: false },
      { state: "copied", preselected: false },
    ]);
    expect(await run(ana, copyFromPrevious, period(1), [{ sourceId: budget.id }])).toEqual({
      ok: false,
      error: "Algum desses itens já foi copiado. Atualize a lista.",
    });
  });
});
