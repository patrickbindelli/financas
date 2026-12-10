import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { type CalendarDate, periodOf, shiftPeriod, today } from "@/lib/dates/dates";
import { spenderOf } from "@/lib/transactions/display";
import { setOpeningBalance } from "@/lib/opening-balance/opening-balance";
import {
  categoriesByUse,
  createTransaction,
  deleteTransaction,
  getTotals,
  getTransaction,
  listPartners,
  listPeriod,
  type TransactionInput,
  updateTransaction,
} from "@/lib/transactions/transactions";

import {
  adminClient,
  deleteTestCategories,
  partnerIds,
  resetLedger,
  signedInClient,
  TEST_PREFIX,
} from "./clients";

let ana: SupabaseClient;
let bruno: SupabaseClient;
let categoryIds: Record<string, string>;

function daysAgo(n: number): CalendarDate {
  const [year, month, day] = today().split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day - n)).toISOString().slice(0, 10);
}

/** A client that fails the test if anything touches the database. */
const noDatabase = new Proxy({} as SupabaseClient, {
  get() {
    throw new Error("the database was called");
  },
});

beforeAll(async () => {
  ana = await signedInClient("partnerA");
  bruno = await signedInClient("partnerB");
  const { data } = await ana.from("categories").select("id, name");
  categoryIds = Object.fromEntries(data!.map((c) => [c.name, c.id]));
});
beforeEach(async () => {
  await resetLedger();
  const result = await setOpeningBalance(ana, {
    amount: "1.000,00",
    negative: false,
    date: daysAgo(90),
  });
  if (!result.ok) throw new Error(result.error);
});
afterAll(deleteTestCategories);

const expense = (fields: Partial<TransactionInput> = {}): TransactionInput => ({
  kind: "expense",
  amount: "45,90",
  date: daysAgo(1),
  categoryId: categoryIds.Mercado,
  ...fields,
});

const income = (fields: Partial<TransactionInput> = {}): TransactionInput => ({
  kind: "income",
  amount: "8.000,00",
  date: daysAgo(1),
  earnerId: partnerIds.partnerA,
  ...fields,
});

async function created(input: TransactionInput, db = ana) {
  const result = await createTransaction(db, input);
  if (!result.ok) throw new Error(result.error);
  return result.id;
}

describe("createTransaction", () => {
  it("records an Expense in centavos", async () => {
    const id = await created(expense({ description: "  Feira  " }));
    expect(await getTransaction(ana, id)).toMatchObject({
      kind: "expense",
      amount: 4590,
      date: daysAgo(1),
      period: periodOf(daysAgo(1)),
      description: "Feira",
      category: { id: categoryIds.Mercado, name: "Mercado", archived: false },
      earner: null,
    });
  });

  it("records a refund as a negative Expense", async () => {
    const id = await created(expense({ amount: "200", refund: true, categoryId: categoryIds.Lazer }));
    expect((await getTransaction(ana, id))?.amount).toBe(-20_000);
  });

  it("records an Income for its Earner, ignoring a refund flag", async () => {
    const id = await created(income({ earnerId: partnerIds.partnerB, refund: true }));
    expect(await getTransaction(ana, id)).toMatchObject({
      kind: "income",
      amount: 800_000,
      category: null,
      earner: { id: partnerIds.partnerB, name: "Bruno" },
    });
  });

  it("stores an empty description as none", async () => {
    const id = await created(expense({ description: "   " }));
    expect((await getTransaction(ana, id))?.description).toBeNull();
  });

  it("moves a Transaction to the next Period when asked", async () => {
    const date = daysAgo(1);
    const period = shiftPeriod(periodOf(date), 1);
    const id = await created(income({ date, period }));
    expect((await getTransaction(ana, id))?.period).toBe(period);
  });

  describe("rejects invalid input before reaching the database", () => {
    it.each([
      ["a missing amount", () => expense({ amount: "" }), "amount", "Campo obrigatório."],
      ["an unreadable amount", () => expense({ amount: "abc" }), "amount", "Valor inválido."],
      ["a zero amount", () => expense({ amount: "0,00" }), "amount", "Informe um valor maior que zero."],
      ["three decimals", () => expense({ amount: "1,234" }), "amount", "Use no máximo duas casas decimais."],
      ["an Expense with no Category", () => expense({ categoryId: "" }), "categoryId", "Escolha uma categoria."],
      ["an Income with no Earner", () => income({ earnerId: "" }), "earnerId", "Escolha quem recebeu."],
      ["a missing date", () => expense({ date: "" }), "date", "Campo obrigatório."],
      ["an impossible date", () => expense({ date: "2027-02-30" }), "date", "Data inválida."],
      ["a future date", () => expense({ date: daysAgo(-1) }), "date", "A data não pode ser depois de hoje."],
      [
        "a Period two away",
        () => expense({ period: shiftPeriod(periodOf(daysAgo(1)), 2) }),
        "period",
        "Escolha o período da data ou um dos vizinhos.",
      ],
      [
        "a long description",
        () => expense({ description: "x".repeat(201) }),
        "description",
        "Use no máximo 200 caracteres.",
      ],
    ])("%s", async (_, input, field, error) => {
      expect(await createTransaction(noDatabase, input())).toEqual({ ok: false, field, error });
    });
  });

  describe("turns database refusals into pt-BR messages", () => {
    it("before the Opening balance", async () => {
      expect(await createTransaction(ana, expense({ date: daysAgo(91) }))).toEqual({
        ok: false,
        field: "date",
        error: "Essa data é anterior ao saldo inicial, que já inclui essa movimentação.",
      });
    });

    it("with no Opening balance", async () => {
      await resetLedger();
      expect(await createTransaction(ana, expense())).toEqual({
        ok: false,
        error: "Informe o saldo inicial antes de lançar transações.",
      });
    });

    it("in an archived Category", async () => {
      const { data } = await ana
        .from("categories")
        .insert({
          name: `${TEST_PREFIX} Arquivada`,
          kind: "fixed",
          archived_at: new Date().toISOString(),
        })
        .select("id")
        .single();
      expect(await createTransaction(ana, expense({ categoryId: data!.id }))).toEqual({
        ok: false,
        field: "categoryId",
        error: "Essa categoria está arquivada. Escolha outra.",
      });
    });

    it("for anything else", async () => {
      const stranger = await signedInClient("stranger");
      expect(await createTransaction(stranger, expense())).toEqual({
        ok: false,
        error: "Algo deu errado. Tente novamente.",
      });
    });
  });
});

describe("the Spender and the Recorder", () => {
  it("saves an Expense's Spender without changing any total", async () => {
    const period = periodOf(daysAgo(1));
    const before = await getTotals(ana, period);
    const id = await created(expense({ spenderId: partnerIds.partnerB }));
    const saved = (await getTransaction(ana, id))!;
    expect(spenderOf(saved)).toMatchObject({ id: partnerIds.partnerB, name: "Bruno" });
    expect((await getTotals(ana, period)).expenses - before.expenses).toBe(4590);
  });

  it("saves an Expense with no Spender as the couple's", async () => {
    const id = await created(expense({ spenderId: "" }));
    expect(spenderOf((await getTransaction(ana, id))!)).toBe("couple");
  });

  it("gives an Expense the default Spender when none is sent", async () => {
    const id = await created(expense({ categoryId: categoryIds.Mercado }));
    expect(spenderOf((await getTransaction(ana, id))!)).toMatchObject({ id: partnerIds.partnerA });
    const rent = await created(expense({ categoryId: categoryIds.Moradia }));
    expect(spenderOf((await getTransaction(ana, rent))!)).toBe("couple");
  });

  it("ignores a Spender on an Income", async () => {
    const id = await created(income({ spenderId: partnerIds.partnerA }));
    expect(spenderOf((await getTransaction(ana, id))!)).toBeNull();
  });

  it("changes the Spender on an update", async () => {
    const id = await created(expense({ spenderId: partnerIds.partnerA }));
    await updateTransaction(bruno, id, expense({ spenderId: "" }));
    expect(spenderOf((await getTransaction(ana, id))!)).toBe("couple");
  });

  it("reads who recorded it, whoever the Earner is", async () => {
    const result = await createTransaction(ana, income({ earnerId: partnerIds.partnerB }));
    if (!result.ok) throw new Error(result.error);
    const listed = (await listPeriod(bruno, result.period)).find((t) => t.id === result.id)!;
    expect(listed.recorder).toMatchObject({ id: partnerIds.partnerA, name: "Ana" });
    expect(listed.earner).toMatchObject({ id: partnerIds.partnerB, name: "Bruno" });
  });

  it("lists both Partners with their avatar colours", async () => {
    expect(await listPartners(ana)).toEqual([
      { id: partnerIds.partnerA, name: "Ana", avatarColor: "teal" },
      { id: partnerIds.partnerB, name: "Bruno", avatarColor: "amber" },
    ]);
  });
});

describe("updateTransaction", () => {
  it("lets a Partner change the other Partner's Transaction", async () => {
    const id = await created(expense({ amount: "50,00" }), bruno);
    const result = await updateTransaction(ana, id, expense({ amount: "55,00" }));
    expect(result).toEqual({ ok: true, id, period: periodOf(daysAgo(1)) });
    expect((await getTransaction(bruno, id))?.amount).toBe(5500);
  });

  it("changes an Expense into an Income", async () => {
    const id = await created(expense());
    await updateTransaction(ana, id, income());
    expect(await getTransaction(ana, id)).toMatchObject({
      kind: "income",
      category: null,
      earner: { id: partnerIds.partnerA },
    });
  });

  it("keeps an archived Category when only the amount changes", async () => {
    const { data } = await ana
      .from("categories")
      .insert({ name: `${TEST_PREFIX} Educação`, kind: "fixed" })
      .select("id")
      .single();
    const id = await created(expense({ categoryId: data!.id }));
    await ana.from("categories").update({ archived_at: new Date().toISOString() }).eq("id", data!.id);

    const result = await updateTransaction(ana, id, expense({ categoryId: data!.id, amount: "99" }));
    expect(result.ok).toBe(true);
    expect((await getTransaction(ana, id))?.category).toMatchObject({
      id: data!.id,
      archived: true,
    });
  });

  it("validates like createTransaction", async () => {
    expect(await updateTransaction(noDatabase, "x", expense({ amount: "0" }))).toEqual({
      ok: false,
      field: "amount",
      error: "Informe um valor maior que zero.",
    });
  });

  it("fails politely when the Transaction is gone", async () => {
    const missing = "00000000-0000-4000-8000-000000000999";
    expect(await updateTransaction(ana, missing, expense())).toEqual({
      ok: false,
      error: "Essa transação não existe mais. Outra pessoa pode tê-la excluído.",
    });
  });
});

describe("deleteTransaction", () => {
  it("removes it from every list and total", async () => {
    const id = await created(expense());
    expect(await deleteTransaction(ana, id)).toEqual({ ok: true });
    expect(await getTransaction(ana, id)).toBeNull();
    expect((await getTotals(ana, periodOf(daysAgo(1)))).expenses).toBe(0);
  });

  it("fails politely when the Transaction is already gone", async () => {
    const id = await created(expense());
    await deleteTransaction(ana, id);
    expect(await deleteTransaction(ana, id)).toEqual({
      ok: false,
      error: "Essa transação não existe mais. Outra pessoa pode tê-la excluído.",
    });
  });
});

describe("listPeriod", () => {
  it("lists one Period's Transactions, newest first", async () => {
    // Two consecutive days in one Period: 40 and 41 days ago, unless a
    // Period starts between them.
    const n = periodOf(daysAgo(40)) === periodOf(daysAgo(41)) ? 40 : 39;
    const date = daysAgo(n);
    const period = periodOf(date);
    const older = await created(expense({ date: daysAgo(n + 1) }));
    const newer = await created(income({ date }));
    const moved = await created(expense({ date, period: shiftPeriod(period, 1) }));

    const ids = (await listPeriod(ana, period)).map((t) => t.id);
    expect(ids).toContain(older);
    expect(ids.indexOf(newer)).toBeLessThan(ids.indexOf(older));
    expect(ids).not.toContain(moved);
    expect((await listPeriod(ana, shiftPeriod(period, 1))).map((t) => t.id)).toContain(moved);
  });
});

describe("getTotals", () => {
  it("gives a Period's Income, Expenses and Leftover", async () => {
    const date = daysAgo(40);
    await created(income({ date, amount: "10.000,00" }));
    await created(expense({ date, amount: "3.000,00" }));
    await created(expense({ date, amount: "500,00" }));
    await created(expense({ date, amount: "200,00", refund: true }));
    expect(await getTotals(ana, periodOf(date))).toEqual({
      income: 1_000_000,
      expenses: 330_000,
      reserves: 0,
      leftover: 670_000,
    });
  });

  it("is all zeros for an empty Period", async () => {
    expect(await getTotals(ana, "2020-01-01")).toEqual({ income: 0, expenses: 0, reserves: 0, leftover: 0 });
  });
});

describe("categoriesByUse", () => {
  it("offers active Categories, most used first, then by name", async () => {
    await created(expense({ categoryId: categoryIds.Farmácia }));
    await created(expense({ categoryId: categoryIds.Lazer }));
    await created(expense({ categoryId: categoryIds.Lazer }));
    await adminClient()
      .from("categories")
      .insert({ name: `${TEST_PREFIX} Velha`, kind: "fixed", archived_at: new Date().toISOString() });

    const names = (await categoriesByUse(ana)).map((c) => c.name);
    expect(names.slice(0, 2)).toEqual(["Lazer", "Farmácia"]);
    expect(names.slice(2, 4)).toEqual(["Alimentação fora", "Assinaturas"]);
    expect(names).not.toContain(`${TEST_PREFIX} Velha`);
  });
});
