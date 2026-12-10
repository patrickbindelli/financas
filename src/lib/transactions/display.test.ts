import { describe, expect, it } from "vitest";

import {
  defaultSpender,
  describeTransaction,
  groupByDay,
  matchesPartner,
  matchesSearch,
  rankSpending,
  suggestDescriptions,
} from "./display";
import type { Partner, Transaction } from "./transactions";

const anaPartner: Partner = { id: "a", name: "Ana", avatarColor: "teal" };

const base: Transaction = {
  id: "1",
  kind: "expense",
  amount: 1000,
  date: "2027-03-10",
  period: "2027-03-01",
  description: null,
  category: { id: "c", name: "Farmácia", color: "red", icon: "pill", archived: false },
  reserve: null,
  earner: null,
  spender: anaPartner,
  recorder: anaPartner,
  plannedItemId: null,
};

const income: Transaction = {
  ...base,
  kind: "income",
  category: null,
  earner: anaPartner,
  spender: null,
};

const caixinha = { id: "r", name: "Caixinha", color: "green", icon: "piggy-bank", archived: false } as const;

const contribution: Transaction = {
  ...base,
  kind: "contribution",
  category: null,
  reserve: caixinha,
  spender: null,
};

const withdrawal: Transaction = { ...contribution, kind: "withdrawal" };

describe("describeTransaction", () => {
  it("uses the description when there is one", () => {
    expect(describeTransaction({ ...base, description: "Remédio" })).toBe("Remédio");
  });

  it("falls back to the Category name for an Expense", () => {
    expect(describeTransaction(base)).toBe("Farmácia");
  });

  it("falls back to the Earner for an Income", () => {
    expect(describeTransaction(income)).toBe("Receita de Ana");
  });

  it("falls back to the Reserve for a Contribution", () => {
    expect(describeTransaction(contribution)).toBe("Guardado em Caixinha");
  });

  it("falls back to the Reserve for a Withdrawal", () => {
    expect(describeTransaction(withdrawal)).toBe("Resgatado de Caixinha");
  });
});

describe("matchesSearch", () => {
  const farmacia = { ...base, description: "Farmácia São João" };

  it("ignores case and accents", () => {
    expect(matchesSearch(farmacia, "farmacia")).toBe(true);
    expect(matchesSearch(farmacia, "SAO JOAO")).toBe(true);
  });

  it("matches anywhere in the text", () => {
    expect(matchesSearch(farmacia, "joão")).toBe(true);
  });

  it("rejects text that isn't there", () => {
    expect(matchesSearch(farmacia, "mercado")).toBe(false);
  });

  it("matches everything when the search is empty", () => {
    expect(matchesSearch(farmacia, "  ")).toBe(true);
  });

  it("searches what is shown when there is no description", () => {
    expect(matchesSearch(income, "receita")).toBe(true);
  });
});

describe("defaultSpender", () => {
  const ana = "ana";

  it("is the Recorder for a Variable Category", () => {
    expect(defaultSpender({ kind: "variable", isCardBill: false }, ana)).toBe(ana);
  });

  it("is the couple for a Fixed Category", () => {
    expect(defaultSpender({ kind: "fixed", isCardBill: false }, ana)).toBeNull();
  });

  it("is the couple for the Card bill Category, though it is Variable", () => {
    expect(defaultSpender({ kind: "variable", isCardBill: true }, ana)).toBeNull();
  });
});

describe("matchesPartner", () => {
  const bruno = { id: "b", name: "Bruno" };
  const ana = { id: "a", name: "Ana" };
  const salary = { kind: "income" as const, earner: bruno, spender: null };
  const brunosExpense = { kind: "expense" as const, earner: null, spender: bruno };
  const couplesExpense = { kind: "expense" as const, earner: null, spender: null };
  const anasExpense = { kind: "expense" as const, earner: null, spender: ana };

  it("lists a Partner's Incomes and the Expenses they or the couple are the Spender of", () => {
    const listed = [salary, brunosExpense, couplesExpense, anasExpense].filter((t) =>
      matchesPartner(t, bruno.id),
    );
    expect(listed).toEqual([salary, brunosExpense, couplesExpense]);
  });

  it("leaves out the other Partner's Income", () => {
    expect(matchesPartner(salary, ana.id)).toBe(false);
  });

  it("lists every Contribution and Withdrawal for either Partner, as they belong to the couple", () => {
    for (const kind of ["contribution", "withdrawal"] as const) {
      const move = { kind, earner: null, spender: null };
      expect(matchesPartner(move, ana.id), kind).toBe(true);
      expect(matchesPartner(move, bruno.id), kind).toBe(true);
    }
  });
});

describe("rankSpending", () => {
  const spent = (name: string, amount: number) => ({ category: { id: name, name }, amount });
  const names = (ranked: { category: { name: string } }[]) => ranked.map((r) => r.category.name);

  it("lists the largest spending first, with the full-length bar", () => {
    const { ranked } = rankSpending([
      spent("Mercado", 90_000),
      spent("Cartão de crédito", 245_000),
      spent("Farmácia", 12_000),
    ]);
    expect(names(ranked)).toEqual(["Cartão de crédito", "Mercado", "Farmácia"]);
    expect(ranked[0].bar).toBe(1);
  });

  it("gives each line a bar proportional to the largest", () => {
    const { ranked } = rankSpending([spent("Mercado", 90_000), spent("Farmácia", 45_000)]);
    expect(ranked.map((r) => r.bar)).toEqual([1, 0.5]);
  });

  it("lists zero or negative spending last, with no bar", () => {
    const { ranked } = rankSpending([
      spent("Lazer", -20_000),
      spent("Outros", 0),
      spent("Mercado", 90_000),
    ]);
    expect(names(ranked)).toEqual(["Mercado", "Outros", "Lazer"]);
    expect(ranked.map((r) => r.bar)).toEqual([1, null, null]);
  });

  it("draws no bars when nothing was spent", () => {
    const { ranked } = rankSpending([spent("Lazer", -20_000)]);
    expect(ranked[0].bar).toBeNull();
  });

  it("folds everything after the limit into one line for the rest", () => {
    const seven = [70, 60, 50, 40, 30, 20, 10].map((n, i) => spent(`C${i + 1}`, n));
    const { ranked, others } = rankSpending(seven, 5);
    expect(names(ranked)).toEqual(["C1", "C2", "C3", "C4", "C5"]);
    expect(others).toEqual({ amount: 30, count: 2 });
  });

  it("has nothing to fold within the limit", () => {
    expect(rankSpending([spent("Mercado", 10)], 5).others).toBeNull();
  });
});

describe("groupByDay", () => {
  const on = (date: string, id: string, fields: Partial<Transaction> = {}): Transaction => ({
    ...base,
    id,
    date,
    ...fields,
  });

  it("shows each date once, newest first, keeping the listed order within a day", () => {
    const days = groupByDay([
      on("2027-03-03", "a"),
      on("2027-03-03", "b"),
      on("2027-03-01", "c"),
    ]);
    expect(days.map((d) => [d.date, d.transactions.map((t) => t.id)])).toEqual([
      ["2027-03-03", ["a", "b"]],
      ["2027-03-01", ["c"]],
    ]);
  });

  it("totals the day's Expenses, subtracting refunds and leaving out Incomes", () => {
    const [day] = groupByDay([
      on("2027-03-03", "a", { amount: 4_000 }),
      on("2027-03-03", "b", { amount: 6_000 }),
      on("2027-03-03", "c", { amount: -1_000 }),
      on("2027-03-03", "d", { kind: "income", amount: 800_000 }),
    ]);
    expect(day.expenses).toBe(9_000);
  });
});

describe("suggestDescriptions", () => {
  const suggestions = [
    { description: "iFood", categoryId: "fora" },
    { description: "Farmácia São João", categoryId: "farmacia" },
    { description: "Curso de inglês", categoryId: "educacao" },
  ];
  const active = new Set(["fora", "farmacia"]);

  it("offers past descriptions matching what was typed, ignoring case and accents, with their Category", () => {
    expect(suggestDescriptions(suggestions, "ifo", active)).toEqual([
      { description: "iFood", categoryId: "fora" },
    ]);
    expect(suggestDescriptions(suggestions, "sao joa", active)).toEqual([
      { description: "Farmácia São João", categoryId: "farmacia" },
    ]);
  });

  it("leaves the Category out when the last one used is no longer active", () => {
    expect(suggestDescriptions(suggestions, "ingl", active)).toEqual([
      { description: "Curso de inglês", categoryId: null },
    ]);
  });

  it("offers nothing until something is typed", () => {
    expect(suggestDescriptions(suggestions, "  ", active)).toEqual([]);
  });
});
