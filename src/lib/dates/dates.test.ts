import { describe, expect, it } from "vitest";

import {
  currentPeriod,
  formatDate,
  formatPeriod,
  nextPeriodDate,
  parseDate,
  periodOf,
  shiftPeriod,
  today,
} from "./dates";
import { PERIOD_CASES } from "./period-cases";

describe("formatDate", () => {
  it("shows a calendar date as dd/mm/aaaa", () => {
    expect(formatDate("2026-12-31")).toBe("31/12/2026");
  });
});

describe("today", () => {
  it("uses São Paulo's date even when UTC has already moved on", () => {
    // 22:30 on 31/12/2026 in São Paulo (UTC-3) is 01:30 on 01/01/2027 in UTC.
    const lateEvening = new Date("2027-01-01T01:30:00Z");
    expect(today(lateEvening)).toBe("2026-12-31");
  });

  it("uses São Paulo's date early in the morning too", () => {
    // 00:10 on 01/01/2027 in São Paulo.
    expect(today(new Date("2027-01-01T03:10:00Z"))).toBe("2027-01-01");
  });
});

describe("parseDate", () => {
  it("reads dd/mm/aaaa", () => {
    expect(parseDate("05/03/2027")).toEqual({ ok: true, date: "2027-03-05" });
  });

  it.each(["31/02/2027", "2027-03-05", "5/3/27", "", "aa/bb/cccc"])(
    "rejects %j",
    (input) => {
      expect(parseDate(input)).toEqual({ ok: false });
    },
  );
});

describe("periodOf", () => {
  it.each(PERIOD_CASES)("puts %s in the Period starting %s", (date, period) => {
    expect(periodOf(date)).toBe(period);
  });
});

describe("shiftPeriod", () => {
  it("steps one Period forward and back", () => {
    expect(shiftPeriod("2027-03-01", 1)).toBe("2027-04-01");
    expect(shiftPeriod("2027-03-01", -1)).toBe("2027-02-01");
  });

  it("crosses years", () => {
    expect(shiftPeriod("2026-12-01", 1)).toBe("2027-01-01");
    expect(shiftPeriod("2027-01-01", -1)).toBe("2026-12-01");
  });
});

describe("formatPeriod", () => {
  it("names a Period after its month, in pt-BR", () => {
    expect(formatPeriod("2027-02-01")).toBe("Fevereiro 2027");
    expect(formatPeriod("2027-03-01")).toBe("Março 2027");
  });
});

describe("currentPeriod", () => {
  it("is the Period today falls in, in São Paulo", () => {
    // 23:00 on 31/01/2027 in São Paulo is already 01/02 in UTC.
    expect(currentPeriod(new Date("2027-02-01T02:00:00Z"))).toBe("2027-02-01");
    // 31/01/2027 itself opens Fevereiro.
    expect(currentPeriod(new Date("2027-01-31T12:00:00Z"))).toBe("2027-02-01");
  });
});

describe("nextPeriodDate", () => {
  it.each([
    ["an ordinary day to the same day next month", "2027-02-10", "2027-03-10"],
    ["a day missing next month to that Period's last day", "2027-01-30", "2027-02-27"],
    ["a Period's first day to the next Period's first day", "2027-01-31", "2027-02-28"],
    ["a day past the next Period's end to its last day", "2027-03-30", "2027-04-29"],
    ["the year's last day, a Period's first, to the next first day", "2026-12-31", "2027-01-31"],
    ["a December day into January", "2026-12-15", "2027-01-15"],
  ])("moves %s", (_, date, expected) => {
    expect(nextPeriodDate(date)).toBe(expected);
  });

  it("keeps a date in the Period before one Period ahead of its own", () => {
    // Fevereiro 2027's "Salário Ana" expected on 30/01/2027, in Janeiro 2027,
    // copied into Março 2027: still a day before its Period starts.
    expect(nextPeriodDate("2027-01-30")).toBe("2027-02-27");
    expect(periodOf("2027-02-27")).toBe("2027-02-01");
  });
});
