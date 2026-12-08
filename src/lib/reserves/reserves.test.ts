import { describe, expect, it } from "vitest";

import { adjustmentFrom, historyOf, type ReserveEntry } from "./reserves";

describe("adjustmentFrom", () => {
  it("is a yield when the real balance is higher", () => {
    expect(adjustmentFrom(1_043_217, 1_040_000)).toEqual({ amount: 3_217, direction: "yield" });
  });

  it("is a loss when the real balance is lower", () => {
    expect(adjustmentFrom(1_038_800, 1_040_000)).toEqual({ amount: -1_200, direction: "loss" });
  });

  it("is nothing when the balances match", () => {
    expect(adjustmentFrom(1_040_000, 1_040_000)).toBeNull();
  });
});

const entry = (
  kind: ReserveEntry["kind"],
  amount: number,
  date: string,
  createdAt = `${date}T12:00:00Z`,
): ReserveEntry => ({ id: `${kind}-${date}-${amount}`, kind, amount, date, createdAt });

describe("historyOf", () => {
  it("lists entries newest first with the balance after each, and the Starting balance last", () => {
    const contribution = entry("contribution", 50_000, "2027-03-05");
    const withdrawal = entry("withdrawal", 20_000, "2027-03-20");

    expect(historyOf(100_000, [contribution, withdrawal])).toEqual([
      { ...withdrawal, balance: 130_000 },
      { ...contribution, balance: 150_000 },
      { kind: "starting", amount: 100_000, balance: 100_000 },
    ]);
  });

  it("orders entries on the same date by when they were recorded", () => {
    const first = entry("contribution", 10_000, "2027-03-05", "2027-03-05T09:00:00Z");
    const second = entry("withdrawal", 4_000, "2027-03-05", "2027-03-05T18:00:00Z");

    expect(historyOf(0, [second, first])).toEqual([
      { ...second, balance: 6_000 },
      { ...first, balance: 10_000 },
      { kind: "starting", amount: 0, balance: 0 },
    ]);
  });

  it("counts a yield as coming in and a loss as going out", () => {
    const yieldEntry = entry("adjustment", 3_217, "2027-03-10");
    const loss = entry("adjustment", -1_200, "2027-03-11");

    expect(historyOf(1_040_000, [yieldEntry, loss]).map((line) => line.balance)).toEqual([
      1_042_017, 1_043_217, 1_040_000,
    ]);
  });

  it("shows a running balance below zero as it is", () => {
    const contribution = entry("contribution", 50_000, "2027-03-10");
    const backdated = entry("withdrawal", 40_000, "2027-03-05");

    expect(historyOf(0, [contribution, backdated]).map((line) => line.balance)).toEqual([
      10_000, -40_000, 0,
    ]);
  });
});
