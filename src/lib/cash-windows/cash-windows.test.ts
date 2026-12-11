import { describe, expect, it } from "vitest";

import type { PlannedItem } from "@/lib/plan/plan";

import { cashWindows } from "./cash-windows";

type Item = Pick<PlannedItem, "id" | "kind" | "amount" | "date" | "link">;

let next = 0;
function item(kind: Item["kind"], amount: number, date: string, fields: Partial<Item> = {}): Item {
  next += 1;
  return { id: `item-${next}`, kind, amount, date, link: null, ...fields };
}

const TODAY = "2027-03-12";
const END_OF_ABRIL = "2027-04-29";

function dates(result: ReturnType<typeof cashWindows>) {
  return result.windows.map((w) => [w.start, w.end]);
}

describe("cashWindows: windows and their dates", () => {
  it("opens a window on each payday after today", () => {
    const result = cashWindows({
      today: TODAY,
      expectedBalance: 0,
      lastDay: END_OF_ABRIL,
      items: [item("income", 400000, "2027-03-20"), item("income", 500000, "2027-04-06")],
    });

    expect(dates(result)).toEqual([
      ["2027-03-12", "2027-03-19"],
      ["2027-03-20", "2027-04-05"],
      ["2027-04-06", "2027-04-29"],
    ]);
  });

  it("opens one window for two incomes on the same day, holding both", () => {
    const salario = item("income", 400000, "2027-03-20");
    const bonus = item("income", 100000, "2027-03-20");
    const result = cashWindows({
      today: TODAY,
      expectedBalance: 0,
      lastDay: END_OF_ABRIL,
      items: [salario, bonus],
    });

    expect(dates(result)).toEqual([
      ["2027-03-12", "2027-03-19"],
      ["2027-03-20", "2027-04-29"],
    ]);
    expect(result.windows[1].incomes).toEqual([salario, bonus]);
  });

  it("puts a salary expected today in the window that starts today", () => {
    const salario = item("income", 400000, "2027-03-20");
    const result = cashWindows({
      today: "2027-03-20",
      expectedBalance: 0,
      lastDay: END_OF_ABRIL,
      items: [salario],
    });

    expect(dates(result)).toEqual([["2027-03-20", "2027-04-29"]]);
    expect(result.windows[0].incomes).toEqual([salario]);
  });

  it("ends the only window on the Current Period's last day when there's no next Plan", () => {
    const result = cashWindows({
      today: TODAY,
      expectedBalance: 0,
      lastDay: "2027-03-30",
      items: [item("bill", 12000, "2027-03-15")],
    });

    expect(dates(result)).toEqual([["2027-03-12", "2027-03-30"]]);
  });
});

describe("cashWindows: which window an item falls in", () => {
  const salario = item("income", 400000, "2027-03-20");

  function place(items: Item[]) {
    return cashWindows({ today: TODAY, expectedBalance: 0, lastDay: END_OF_ABRIL, items });
  }

  it("puts rent due after payday in the payday's window", () => {
    const aluguel = item("bill", 650000, "2027-03-22");
    const result = place([salario, aluguel]);

    expect(result.windows[0].outflows).toEqual([]);
    expect(result.windows[1].outflows).toEqual([aluguel]);
  });

  it("puts a Late bill in the first window", () => {
    const internet = item("bill", 12000, "2027-03-10");
    const result = place([salario, internet]);

    expect(result.windows[0].outflows).toEqual([internet]);
  });

  it("leaves fulfilled items out of every window", () => {
    const link = { transactionId: "t-1", amount: 9000 };
    const luz = item("bill", 9000, "2027-03-15", { link });
    const paidSalary = item("income", 300000, "2027-03-25", { link });
    const result = place([salario, luz, paidSalary]);

    expect(dates(result)).toEqual([
      ["2027-03-12", "2027-03-19"],
      ["2027-03-20", "2027-04-29"],
    ]);
    expect(result.windows.flatMap((w) => [...w.incomes, ...w.outflows])).toEqual([salario]);
  });

  it("puts an item dated after the last day in the last window", () => {
    const caixinha = item("contribution", 50000, "2027-05-02");
    const result = place([salario, caixinha]);

    expect(result.windows[1].outflows).toEqual([caixinha]);
  });
});

describe("cashWindows: a Late income", () => {
  it("opens no window, adds no money, and is listed as not counted", () => {
    const salarioAna = item("income", 500000, "2027-03-06");
    const result = cashWindows({
      today: TODAY,
      expectedBalance: 100000,
      lastDay: "2027-03-30",
      items: [salarioAna],
    });

    expect(dates(result)).toEqual([["2027-03-12", "2027-03-30"]]);
    expect(result.windows[0].incomes).toEqual([]);
    expect(result.windows[0].closing).toBe(100000);
    expect(result.uncounted).toEqual([salarioAna]);
  });
});

describe("cashWindows: money", () => {
  // The spec's "Money carried to payday".
  const carried = () =>
    cashWindows({
      today: TODAY,
      expectedBalance: 300000,
      lastDay: "2027-03-30",
      items: [
        item("bill", 12000, "2027-03-15"),
        item("income", 400000, "2027-03-20"),
        item("bill", 650000, "2027-03-22"),
      ],
    });

  it("carries what a window ends with into the next, adding its payday's incomes", () => {
    const [first, second] = carried().windows;

    expect([first.opening, first.closing]).toEqual([300000, 288000]);
    expect([second.opening, second.closing]).toEqual([688000, 38000]);
  });

  it("frees only what later windows don't need", () => {
    const [first, second] = carried().windows;

    expect(first.free).toBe(38000);
    expect(second.free).toBe(38000);
  });

  it("frees nothing when a later window is short", () => {
    const [first] = cashWindows({
      today: TODAY,
      expectedBalance: 100000,
      lastDay: "2027-03-30",
      items: [item("income", 500000, "2027-03-20"), item("bill", 650000, "2027-03-22")],
    }).windows;

    expect(first.closing).toBe(100000);
    expect(first.free).toBe(0);
  });
});

describe("cashWindows: a short window", () => {
  it("shows what is missing when rent is bigger than the money", () => {
    const [window] = cashWindows({
      today: TODAY,
      expectedBalance: 600000,
      lastDay: "2027-03-30",
      items: [item("bill", 650000, "2027-03-22")],
    }).windows;

    expect(window.missing).toBe(50000);
  });

  it("misses nothing when the money is enough", () => {
    const [window] = cashWindows({
      today: TODAY,
      expectedBalance: 650000,
      lastDay: "2027-03-30",
      items: [item("bill", 650000, "2027-03-22")],
    }).windows;

    expect(window.missing).toBe(0);
  });
});

describe("cashWindows: postponement hints", () => {
  it("suggests moving a contribution to the payday after the short window", () => {
    // The spec's "Caixinha before the rent".
    const caixinha = item("contribution", 50000, "2027-03-15");
    const result = cashWindows({
      today: TODAY,
      expectedBalance: 200000,
      lastDay: END_OF_ABRIL,
      items: [
        caixinha,
        item("income", 400000, "2027-03-20"),
        item("bill", 650000, "2027-03-22"),
        item("income", 500000, "2027-04-06"),
      ],
    });

    expect(result.windows[1].missing).toBe(100000);
    expect(result.postpone).toEqual(new Map([[caixinha.id, "2027-04-06"]]));
    expect(caixinha.date).toBe("2027-03-15");
  });

  it("gives no hint when only the last window is short", () => {
    const caixinha = item("contribution", 50000, "2027-03-22");
    const result = cashWindows({
      today: TODAY,
      expectedBalance: 100000,
      lastDay: "2027-03-30",
      items: [
        item("income", 400000, "2027-03-20"),
        caixinha,
        item("bill", 650000, "2027-03-22"),
      ],
    });

    expect(result.windows.at(-1)?.missing).toBe(200000);
    expect(result.postpone.size).toBe(0);
  });

  it("gives no hint for a contribution after the short window", () => {
    const caixinha = item("contribution", 50000, "2027-04-10");
    const result = cashWindows({
      today: TODAY,
      expectedBalance: 600000,
      lastDay: END_OF_ABRIL,
      items: [
        item("bill", 650000, "2027-03-15"),
        item("income", 400000, "2027-03-20"),
        item("income", 500000, "2027-04-06"),
        caixinha,
      ],
    });

    expect(result.windows[0].missing).toBe(50000);
    expect(result.postpone.size).toBe(0);
  });
});
