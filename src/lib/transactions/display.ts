import type { CalendarDate } from "@/lib/dates/dates";
import { type Centavos, sum } from "@/lib/money/money";

import type { Spender, Transaction } from "./transactions";

type Describable = Pick<Transaction, "kind" | "description" | "category" | "reserve" | "earner">;

/** How a Transaction is listed: its description, or a fallback when it has none. */
export function describeTransaction(t: Describable): string {
  if (t.description) return t.description;
  switch (t.kind) {
    case "expense":
      return t.category?.name ?? "";
    case "income":
      return `Receita de ${t.earner?.name ?? ""}`.trim();
    case "contribution":
      return `Guardado em ${t.reserve?.name ?? ""}`.trim();
    case "withdrawal":
      return `Resgatado de ${t.reserve?.name ?? ""}`.trim();
  }
}

/** Lowercase without accents, so "farmacia" finds "Farmácia". */
export function fold(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Whether the search text appears in what is listed for the Transaction. */
export function matchesSearch(t: Describable, search: string): boolean {
  const query = fold(search.trim());
  return query === "" || fold(describeTransaction(t)).includes(query);
}

/**
 * The Spender an Expense gets unless a Partner picks one: a Partner's id, or
 * null for the couple ("Casal").
 */
export function defaultSpender(
  category: { kind: "fixed" | "variable"; isCardBill: boolean },
  recorderId: string,
): string | null {
  return category.kind === "variable" && !category.isCardBill ? recorderId : null;
}

type Attributable = {
  kind: Transaction["kind"];
  earner: { id: string } | null;
  /** On an Expense, null is the couple ("Casal"). */
  spender: { id: string } | null;
};

/**
 * The "Quem" filter: a Partner's Incomes, the Expenses they or the couple are
 * the Spender of, and every Contribution and Withdrawal, which belong to the
 * couple.
 */
export function matchesPartner(t: Attributable, partnerId: string): boolean {
  switch (t.kind) {
    case "income":
      return t.earner?.id === partnerId;
    case "expense":
      return t.spender === null || t.spender.id === partnerId;
    case "contribution":
    case "withdrawal":
      return true;
  }
}

/** An Expense's Spender, or null for any other kind, which has none. */
export function spenderOf(t: Pick<Transaction, "kind" | "spender">): Spender | null {
  if (t.kind !== "expense") return null;
  return t.spender ?? "couple";
}

/** One Category's spending in a Period, as the `category_spending` view gives it. */
export type CategorySpending<C> = { category: C; amount: Centavos };

/** A ranked line: `bar` is its length relative to the largest, or null for none. */
export type RankedSpending<C> = CategorySpending<C> & { bar: number | null };

/**
 * Spending by Category, largest first, with bars proportional to the largest.
 * Zero or negative spending comes last, with no bar. With a `limit`, the lines
 * after it are folded into `others` ("Outras").
 */
export function rankSpending<C>(
  rows: CategorySpending<C>[],
  limit = Infinity,
): { ranked: RankedSpending<C>[]; others: { amount: Centavos; count: number } | null } {
  const sorted = [...rows].sort((a, b) => b.amount - a.amount);
  const largest = sorted[0]?.amount ?? 0;
  const ranked = sorted.map((row) => ({
    ...row,
    bar: row.amount > 0 ? row.amount / largest : null,
  }));
  const rest = ranked.slice(limit);
  return {
    ranked: ranked.slice(0, limit),
    others: rest.length > 0 ? { amount: sum(rest.map((r) => r.amount)), count: rest.length } : null,
  };
}

export type Day<T> = { date: CalendarDate; transactions: T[]; expenses: Centavos };

/**
 * The timeline: one entry per date, newest first, keeping the given order
 * within a day, with that day's Expenses net of refunds. Incomes don't count.
 * Display only: Period totals come from the database.
 */
export function groupByDay<T extends Pick<Transaction, "date" | "kind" | "amount">>(
  transactions: T[],
): Day<T>[] {
  const days = new Map<CalendarDate, Day<T>>();
  const newestFirst = [...transactions].sort((a, b) => b.date.localeCompare(a.date));
  for (const t of newestFirst) {
    const day = days.get(t.date) ?? { date: t.date, transactions: [], expenses: 0 };
    day.transactions.push(t);
    if (t.kind === "expense") day.expenses += t.amount;
    days.set(t.date, day);
  }
  return [...days.values()];
}

/** A past Expense description and the Category it was last used with. */
export type DescriptionSuggestion = { description: string; categoryId: string };

/**
 * Past descriptions that contain what was typed, ignoring case and accents,
 * latest first. A suggestion whose Category is no longer active fills in only
 * the description.
 */
export function suggestDescriptions(
  suggestions: DescriptionSuggestion[],
  typed: string,
  activeCategoryIds: ReadonlySet<string>,
): { description: string; categoryId: string | null }[] {
  const query = fold(typed.trim());
  if (query === "") return [];
  return suggestions
    .filter((s) => fold(s.description).includes(query))
    .map((s) => ({
      description: s.description,
      categoryId: activeCategoryIds.has(s.categoryId) ? s.categoryId : null,
    }));
}
