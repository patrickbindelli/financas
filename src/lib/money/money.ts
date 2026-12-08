/**
 * BRL amounts as whole centavos (integers). Floats never hold money.
 */
export type Centavos = number;

const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

/** Formats centavos as `R$ 1.234,56`. */
export function formatBRL(amount: Centavos): string {
  return brl.format(amount / 100);
}

/** Digits with optional dot-grouped thousands and an optional comma fraction. */
const AMOUNT = /^(\d+|\d{1,3}(\.\d{3})+)(,\d+)?$/;

export type ParseResult =
  | { ok: true; amount: Centavos }
  | { ok: false; error: "invalid" | "too-precise" };

/**
 * Reads an amount typed the Brazilian way: comma for decimals, dots for
 * thousands. Works on the digits as text, so no float rounding is involved.
 */
export function parseBRL(input: string): ParseResult {
  let text = input.trim();
  // Phone keypads may only offer a dot: "12.5" means R$ 12,50.
  if (!text.includes(",") && /^[^.]*\.\d{1,2}$/.test(text)) {
    text = text.replace(".", ",");
  }
  if (!AMOUNT.test(text)) return { ok: false, error: "invalid" };
  const [whole, fraction = ""] = text.replaceAll(".", "").split(",");
  if (fraction.length > 2) return { ok: false, error: "too-precise" };
  const centavos = Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
  return { ok: true, amount: centavos };
}

/** Adds amounts exactly. */
export function sum(amounts: readonly Centavos[]): Centavos {
  return amounts.reduce((total, amount) => total + amount, 0);
}

const typed = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Writes an amount as a Partner would type it (`1.234,56`), without sign, to prefill a form. */
export function formatTyped(amount: Centavos): string {
  return typed.format(Math.abs(amount) / 100);
}

/** The most digits an amount field takes: far past any household amount, and exact as a number. */
const MAX_DIGITS = 13;

/**
 * Bank-style entry: a typed digit shifts the amount one place left in
 * centavos, so `8`, `0`, `0` reads R$ 0,08, R$ 0,80, R$ 8,00.
 */
export function typeDigit(amount: Centavos, key: string): Centavos {
  if (!/^\d$/.test(key)) return amount;
  if (String(Math.abs(amount)).length >= MAX_DIGITS) return amount;
  return amount * 10 + Number(key);
}

/** Undoes the last typed digit: R$ 8,00 becomes R$ 0,80. */
export function deleteDigit(amount: Centavos): Centavos {
  return Math.trunc(amount / 10);
}
