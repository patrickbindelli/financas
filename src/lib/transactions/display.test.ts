import { describe, expect, it } from "vitest";

import { describeTransaction, matchesSearch } from "./display";
import type { Transaction } from "./transactions";

const base: Transaction = {
  id: "1",
  kind: "expense",
  amount: 1000,
  date: "2027-03-10",
  period: "2027-03-01",
  description: null,
  category: { id: "c", name: "Farmácia", archived: false },
  earner: null,
};

const income: Transaction = {
  ...base,
  kind: "income",
  category: null,
  earner: { id: "a", name: "Ana" },
};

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
