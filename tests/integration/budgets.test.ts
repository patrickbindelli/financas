import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { budgets, categories } from "@/db/schema";
import { type CalendarDate, type Period, periodOf, shiftPeriod, today } from "@/lib/dates/dates";
import { setOpeningBalance } from "@/lib/opening-balance/opening-balance";
import {
  createBudget,
  createPlannedItem,
  deleteBudget,
  link,
  listBudgets,
  listPlan,
  updateBudget,
} from "@/lib/plan/plan";
import { createTransaction, type TransactionInput } from "@/lib/transactions/transactions";

import { asPartner, db, resetLedger, run } from "./db";

const ana = "partnerA";
let mercado: string;

function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

const period = (by = 0): Period => shiftPeriod(periodOf(today()), by);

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
beforeEach(async () => {
  await resetLedger();
  const result = await run(ana, setOpeningBalance, {
    amount: "0",
    negative: false,
    date: daysAgo(90),
  });
  if (!result.ok) throw new Error(result.error);
});
afterAll(resetLedger);

async function addBudget(categoryId: string, amount: number, p = period()) {
  await asPartner(ana, (tx) => tx.insert(budgets).values({ period: p, categoryId, amount }));
}

async function expense(categoryId: string, amount: string, fields: Partial<TransactionInput> = {}) {
  const result = await run(ana, createTransaction, {
    kind: "expense",
    amount,
    date: today(),
    categoryId,
    ...fields,
  });
  if (!result.ok) throw new Error(result.error);
  return result.id;
}

/** What each of a Period's Budgets has spent, by Category. */
async function spentIn(p: Period) {
  const list = await run(ana, listBudgets, p);
  return Object.fromEntries(list.map((b) => [b.categoryId, b.spent]));
}

describe("what a Budget has spent", () => {
  it("adds up the Expenses in its Category and Period", async () => {
    await addBudget(mercado, 80_000);
    await expense(mercado, "200,00");
    await expense(mercado, "120,00");
    expect(await spentIn(period())).toEqual({ [mercado]: 32_000 });
  });

  it("gives a refund back to the Budget", async () => {
    await addBudget(mercado, 80_000);
    await expense(mercado, "200,00");
    await expense(mercado, "120,00");
    await expense(mercado, "20,00", { refund: true });
    expect(await spentIn(period())).toEqual({ [mercado]: 30_000 });
  });

  it("leaves out an Expense fulfilling a Planned bill", async () => {
    const transporte = await categoryNamed("Transporte");
    await addBudget(transporte, 40_000);
    await expense(transporte, "35,00");
    const created = await run(ana, createPlannedItem, period(), {
      kind: "bill",
      name: "IPVA",
      amount: "1.500,00",
      date: today(),
      categoryId: transporte,
    });
    if (!created.ok) throw new Error(created.error);
    const ipva = await expense(transporte, "1.500,00");
    expect(await spentIn(period())).toEqual({ [transporte]: 153_500 });

    const [item] = await run(ana, listPlan, period());
    expect(await run(ana, link, item.id, ipva)).toEqual({ ok: true });
    expect(await spentIn(period())).toEqual({ [transporte]: 3_500 });
  });

  it("counts an Expense only toward the Period it was moved to", async () => {
    await addBudget(mercado, 80_000);
    await addBudget(mercado, 80_000, period(1));
    await expense(mercado, "50,00", { period: period(1) });
    expect(await spentIn(period())).toEqual({ [mercado]: 0 });
    expect(await spentIn(period(1))).toEqual({ [mercado]: 5_000 });
  });

  it("leaves out Expenses in other Categories", async () => {
    await addBudget(mercado, 80_000);
    await expense(await categoryNamed("Farmácia"), "40,00");
    expect(await spentIn(period())).toEqual({ [mercado]: 0 });
  });
});

describe("Budget writes", () => {
  it("adds, changes and deletes a Budget, and explains each refusal in pt-BR", async () => {
    const created = await run(ana, createBudget, period(), { categoryId: mercado, amount: "800,00" });
    if (!created.ok) throw new Error(created.error);

    expect(await run(ana, createBudget, period(), { categoryId: mercado, amount: "100,00" })).toEqual({
      ok: false,
      error: "Esta categoria já tem orçamento neste mês.",
      field: "categoryId",
    });
    expect(
      await run(ana, createBudget, period(), {
        categoryId: await categoryNamed("Moradia"),
        amount: "100,00",
      }),
    ).toEqual({
      ok: false,
      error: "Orçamentos são só para categorias variáveis. Escolha outra.",
      field: "categoryId",
    });
    expect(
      await run(ana, createBudget, period(), {
        categoryId: await categoryNamed("Cartão de crédito"),
        amount: "100,00",
      }),
    ).toEqual({
      ok: false,
      error:
        "O cartão de crédito entra no plano como conta, não como orçamento. Escolha outra categoria.",
      field: "categoryId",
    });
    expect(
      await run(ana, createBudget, period(-1), { categoryId: mercado, amount: "100,00" }),
    ).toEqual({ ok: false, error: "Só dá para mudar o plano do período atual e do próximo." });
    expect(await run(ana, createBudget, period(), { categoryId: mercado, amount: "0" })).toEqual({
      ok: false,
      error: "Informe um valor maior que zero.",
      field: "amount",
    });

    const lazer = await categoryNamed("Lazer");
    expect(await run(ana, updateBudget, created.id, { categoryId: lazer, amount: "300,00" })).toEqual(
      { ok: true, id: created.id },
    );
    expect(await run(ana, deleteBudget, created.id)).toEqual({ ok: true });
    expect(await run(ana, deleteBudget, created.id)).toEqual({
      ok: false,
      error: "Esse orçamento não existe mais. Outra pessoa pode tê-lo excluído.",
    });
  });
});
