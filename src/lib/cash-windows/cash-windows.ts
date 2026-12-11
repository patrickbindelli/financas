import { type CalendarDate, dayBefore } from "@/lib/dates/dates";
import { type Centavos, sum } from "@/lib/money/money";
import type { PlannedItem } from "@/lib/plan/plan";

// Cash windows: the pending Planned items of the Current and next Period's
// Plans, split between paydays. See openspec/specs/cash-windows/spec.md.

export type CashWindowItem = Pick<PlannedItem, "id" | "kind" | "amount" | "date" | "link">;

export type CashWindow<T extends CashWindowItem> = {
  start: CalendarDate;
  end: CalendarDate;
  incomes: T[];
  /** Its pending Planned bills and contributions. */
  outflows: T[];
  /** What the previous window left (the Expected balance for the first), plus its incomes. */
  opening: Centavos;
  /** Its opening less its outflows. */
  closing: Centavos;
  /** Free cash: what can be spent here without leaving a later window short. */
  free: Centavos;
  /** How much it ends below zero: 0 unless the window is short. */
  missing: Centavos;
};

export type CashWindows<T extends CashWindowItem> = {
  windows: CashWindow<T>[];
  /** Late Planned incomes: pending past their Expected date, so not counted. */
  uncounted: T[];
  /**
   * Postponement hints, by Planned contribution id: the date to move it to so
   * a short window isn't short. A hint only; nothing moves by itself.
   */
  postpone: Map<string, CalendarDate>;
};

/**
 * Splits the pending Planned items into Cash windows between paydays, starting
 * today with the Expected balance and ending on `lastDay`. Fulfilled items are
 * left out. Callers get their own item objects back.
 */
export function cashWindows<T extends CashWindowItem>({
  today,
  expectedBalance,
  items,
  lastDay,
}: {
  today: CalendarDate;
  expectedBalance: Centavos;
  items: readonly T[];
  lastDay: CalendarDate;
}): CashWindows<T> {
  const pending = items.filter((i) => !i.link);
  const incomes = pending.filter((i) => i.kind === "income" && i.date >= today);
  const paydays = [...new Set(incomes.map((i) => i.date).filter((d) => d > today))].sort();
  const starts = [today, ...paydays];
  const windows: CashWindow<T>[] = starts.map((start, k) => ({
    start,
    end: k + 1 < starts.length ? dayBefore(starts[k + 1]) : lastDay,
    incomes: [],
    outflows: [],
    opening: 0,
    closing: 0,
    free: 0,
    missing: 0,
  }));

  // The window a date falls in: the last one starting on or before it.
  const windowOf = (date: CalendarDate) => {
    let k = 0;
    while (k + 1 < starts.length && starts[k + 1] <= date) k += 1;
    return windows[k];
  };

  // A date before today lands in the first window, and one after the last day
  // in the last window.
  for (const income of incomes) windowOf(income.date).incomes.push(income);
  for (const outflow of pending.filter((i) => i.kind !== "income")) {
    windowOf(outflow.date).outflows.push(outflow);
  }

  let carried = expectedBalance;
  for (const w of windows) {
    w.opening = carried + sum(w.incomes.map((i) => i.amount));
    w.closing = w.opening - sum(w.outflows.map((i) => i.amount));
    w.missing = Math.max(0, -w.closing);
    carried = w.closing;
  }

  // The smallest closing from each window on, never below zero.
  let lowest = Infinity;
  for (const w of windows.toReversed()) {
    lowest = Math.min(lowest, w.closing);
    w.free = Math.max(0, lowest);
  }

  // Each contribution in or before the first short window from it moves to the
  // window after that one. None when that short window is the last.
  const postpone = new Map<string, CalendarDate>();
  windows.forEach((w, c) => {
    const s = windows.findIndex((later, k) => k >= c && later.missing > 0);
    if (s === -1 || s === windows.length - 1) return;
    for (const outflow of w.outflows) {
      if (outflow.kind === "contribution") postpone.set(outflow.id, windows[s + 1].start);
    }
  });

  const uncounted = pending.filter((i) => i.kind === "income" && i.date < today);
  return { windows, uncounted, postpone };
}
