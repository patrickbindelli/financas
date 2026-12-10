import { describe, expect, it } from "vitest";

import { itemState, type PlannedItem, planSummary, projectedLeftover } from "./plan";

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

describe("planSummary", () => {
  it("totals planned and linked amounts per kind", () => {
    const items = [
      item("bill", 250_000, linked(255_000)),
      item("bill", 150_000, linked(160_000)),
      item("income", 600_000, linked(600_000)),
      item("income", 100_000),
    ];
    expect(planSummary(items)).toEqual({
      income: { planned: 700_000, actual: 600_000, pending: 100_000 },
      bill: { planned: 400_000, actual: 415_000, pending: 0 },
      contribution: { planned: 0, actual: 0, pending: 0 },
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
