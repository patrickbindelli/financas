import { describe, expect, it } from "vitest";

import { formatDate, parseDate, today } from "./dates";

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
