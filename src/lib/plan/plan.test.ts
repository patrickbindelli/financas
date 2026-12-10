import { describe, expect, it } from "vitest";

import {
  type Budget,
  budgetDifference,
  difference,
  itemState,
  type PlannedItem,
  planSummary,
  projectedLeftover,
  projectedParts,
} from "./plan";

let next = 0;
function item(
  kind: PlannedItem["kind"],
  amount: number,
  fields: Partial<PlannedItem> = {},
): PlannedItem {
  next += 1;
  return {
    id: `item-${next}`,
    kind,
    name: kind === "contribution" ? null : `Item ${next}`,
    amount,
    period: "2027-03-01",
    date: "2027-03-10",
    earnerId: null,
    categoryId: null,
    reserveId: null,
    copiedFrom: null,
    link: null,
    ...fields,
  };
}

function budget(amount: number, spent: number): Budget {
  next += 1;
  return {
    id: `budget-${next}`,
    period: "2027-03-01",
    categoryId: `category-${next}`,
    amount,
    copiedFrom: null,
    spent,
  };
}

const linked = (amount: number) => ({ link: { transactionId: `tx-${amount}`, amount } });

describe("projectedLeftover", () => {
  it("takes pending bills and contributions from the Leftover", () => {
    const items = [item("bill", 250_000), item("contribution", 100_000)];
    expect(projectedLeftover(900_000, items)).toBe(550_000);
  });

  it("adds a salary still to come", () => {
    expect(projectedLeftover(-200_000, [item("income", 600_000)])).toBe(400_000);
  });

  it("counts a fulfilled item only through its Transaction, already in the Leftover", () => {
    // An Income of 6.000,00 and the Expense of 2.100,00 fulfilling "Aluguel".
    const leftover = 600_000 - 210_000;
    expect(projectedLeftover(leftover, [item("bill", 200_000, linked(210_000))])).toBe(390_000);
  });
});

describe("projectedParts with Budgets", () => {
  it("takes what a Budget has left from the Projected leftover", () => {
    // "Budget partly spent": R$ 800,00 for "Mercado", R$ 320,00 spent.
    expect(projectedParts(500_000, [], [budget(80_000, 32_000)]).projected).toBe(452_000);
  });

  it("never adds back what an overspent Budget went over", () => {
    // "Budget overspent": R$ 800,00 for "Mercado", R$ 880,00 spent.
    expect(projectedParts(500_000, [], [budget(80_000, 88_000)]).projected).toBe(500_000);
  });

  it("shows how the Projected leftover is reached", () => {
    const items = [item("bill", 250_000), item("contribution", 100_000)];
    const budgets = [budget(80_000, 32_000)];
    expect(projectedParts(900_000, items, budgets)).toEqual({
      soFar: 900_000,
      toCome: 0,
      toPay: 250_000,
      toSetAside: 100_000,
      toSpend: 48_000,
      projected: 502_000,
    });
  });
});

describe("difference", () => {
  it.each([
    ["a bill paid above the estimate", item("bill", 18_000, linked(21_200)), -3_200],
    ["a bill paid below the estimate", item("bill", 18_000, linked(17_000)), 1_000],
    ["a higher salary", item("income", 600_000, linked(620_000)), 20_000],
    ["more set aside", item("contribution", 100_000, linked(120_000)), -20_000],
  ])("is signed by its effect on the Leftover for %s", (_, fulfilled, expected) => {
    expect(difference(fulfilled)).toBe(expected);
  });

  it("is null while the item is pending", () => {
    expect(difference(item("bill", 18_000))).toBeNull();
  });
});

describe("budgetDifference", () => {
  it("is what was left unspent", () => {
    // "Feira under budget": R$ 300,00, R$ 250,00 spent.
    expect(budgetDifference(budget(30_000, 25_000))).toBe(5_000);
  });

  it("is negative for an overspent Budget", () => {
    expect(budgetDifference(budget(30_000, 32_000))).toBe(-2_000);
  });
});

describe("planSummary", () => {
  it("totals planned and linked amounts per kind", () => {
    const items = [
      item("bill", 250_000, linked(255_000)),
      item("bill", 150_000, linked(160_000)),
      item("income", 600_000, linked(600_000)),
      item("income", 100_000),
    ];
    expect(planSummary(items)).toMatchObject({
      income: { planned: 700_000, actual: 600_000, pending: 100_000 },
      bill: { planned: 400_000, actual: 415_000, pending: 0 },
      contribution: { planned: 0, actual: 0, pending: 0 },
    });
  });

  it("sums the Differences of a group's fulfilled items only", () => {
    // "Bills so far": "Luz" 180,00 paid 212,00, "Água" 90,00 paid 80,00, "Internet" pending.
    const items = [
      item("bill", 18_000, linked(21_200)),
      item("bill", 9_000, linked(8_000)),
      item("bill", 12_000),
    ];
    expect(planSummary(items).bill.difference).toBe(-2_200);
  });

  it("compares fulfilled bills with what was paid, and keeps the never-paid apart", () => {
    // "Last month": 4.000,00 planned; 3.800,00 fulfilled for 3.950,00; 200,00 never paid.
    const items = [
      item("bill", 250_000, linked(255_000)),
      item("bill", 130_000, linked(140_000)),
      item("bill", 20_000),
    ];
    expect(planSummary(items).bill).toEqual({
      planned: 400_000,
      fulfilledPlanned: 380_000,
      actual: 395_000,
      difference: -15_000,
      pending: 20_000,
    });
  });

  it("totals Budgets: planned, spent, left and their Difference", () => {
    // "Budgets last month": 1.100,00 planned, 1.050,00 spent.
    const budgets = [budget(80_000, 82_000), budget(30_000, 23_000)];
    expect(planSummary([], budgets).budgets).toEqual({
      planned: 110_000,
      spent: 105_000,
      left: 7_000,
      difference: 5_000,
    });
  });
});

describe("itemState", () => {
  const today = "2027-03-12";

  it("marks a pending bill past its Due date late", () => {
    expect(itemState(item("bill", 10_000, { date: "2027-03-10" }), today)).toBe("late");
  });

  it("marks a pending income past its Expected date late", () => {
    expect(itemState(item("income", 10_000, { date: "2027-03-11" }), today)).toBe("late");
  });

  it("never marks a fulfilled item late", () => {
    const paidLate = item("bill", 10_000, { date: "2027-03-10", ...linked(10_000) });
    expect(itemState(paidLate, today)).toBe("fulfilled");
  });

  it("never marks a Planned contribution late", () => {
    expect(itemState(item("contribution", 10_000, { date: "2027-03-01" }), today)).toBe("pending");
  });

  it("leaves an item due today pending", () => {
    expect(itemState(item("bill", 10_000, { date: today }), today)).toBe("pending");
  });
});
