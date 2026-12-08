import { describe, expect, it } from "vitest";

import {
  type Centavos,
  deleteDigit,
  formatBRL,
  formatTyped,
  parseBRL,
  sum,
  typeDigit,
} from "./money";

/** Intl uses non-breaking spaces; compare with plain spaces. */
const plain = (s: string) => s.replace(/\s/g, " ");

describe("formatBRL", () => {
  it("shows a large amount with dot thousands and comma decimals", () => {
    expect(plain(formatBRL(123456750))).toBe("R$ 1.234.567,50");
  });

  it("puts the minus sign before the currency symbol", () => {
    expect(plain(formatBRL(-4200))).toBe("-R$ 42,00");
  });
});

describe("parseBRL", () => {
  it("reads a comma as the decimal separator and dots as thousands", () => {
    expect(parseBRL("1.234,56")).toEqual({ ok: true, amount: 123456 });
  });

  it("reads a dot followed by three digits as a thousands separator", () => {
    expect(parseBRL("1.234")).toEqual({ ok: true, amount: 123400 });
  });

  it("reads a lone dot with one or two final digits as decimals, for phone keypads", () => {
    expect(parseBRL("12.5")).toEqual({ ok: true, amount: 1250 });
  });

  it("rejects amounts more precise than a centavo", () => {
    expect(parseBRL("10,555")).toEqual({ ok: false, error: "too-precise" });
  });

  it.each(["", "abc", "1,2,3", "R$", "12,a"])("rejects %j as invalid", (input) => {
    expect(parseBRL(input)).toEqual({ ok: false, error: "invalid" });
  });
});

describe("sum", () => {
  const amount = (input: string): Centavos => {
    const parsed = parseBRL(input);
    if (!parsed.ok) throw new Error(`bad fixture ${input}`);
    return parsed.amount;
  };

  it("adds centavos without rounding error", () => {
    expect(plain(formatBRL(sum([amount("0,10"), amount("0,20")])))).toBe("R$ 0,30");
  });
});

describe("formatTyped", () => {
  it("writes an amount the way it would be typed, without sign or symbol", () => {
    expect(formatTyped(123456)).toBe("1.234,56");
    expect(formatTyped(-4590)).toBe("45,90");
    expect(formatTyped(0)).toBe("0,00");
  });

  it("reads back to the same amount", () => {
    expect(parseBRL(formatTyped(100_000_00))).toEqual({ ok: true, amount: 100_000_00 });
  });
});

describe("typeDigit", () => {
  it("fills the amount from the right, as on a bank app", () => {
    const typed: string[] = [];
    let amount: Centavos = 0;
    for (const key of ["8", "0", "0"]) {
      amount = typeDigit(amount, key);
      typed.push(plain(formatBRL(amount)));
    }
    expect(typed).toEqual(["R$ 0,08", "R$ 0,80", "R$ 8,00"]);
  });

  it("ignores keys that aren't digits", () => {
    const amount = ["1", ",", "5"].reduce(typeDigit, 0);
    expect(plain(formatBRL(amount))).toBe("R$ 0,15");
  });

  it("stops taking digits at thirteen", () => {
    const thirteen = "1234567890123".split("").reduce(typeDigit, 0);
    expect(typeDigit(thirteen, "4")).toBe(1_234_567_890_123);
  });
});

describe("deleteDigit", () => {
  it("removes the last digit typed", () => {
    expect(plain(formatBRL(deleteDigit(800)))).toBe("R$ 0,80");
  });

  it("leaves an empty amount at zero", () => {
    expect(deleteDigit(0)).toBe(0);
  });
});
