import type { PartnerDb } from "@/db/partner";
import { type CalendarDate, lastDayOf, type Period, shiftPeriod } from "@/lib/dates/dates";
import type { Centavos } from "@/lib/money/money";
import { listBudgets, listPlan, type PlanEntry } from "@/lib/plan/plan";

import { cashWindows, type CashWindows } from "./cash-windows";

/**
 * The Cash windows of the Current and next Period's Plans, or null when
 * neither has a pending Planned item. `currentItems` is the Current Period's
 * Plan, which the caller has already loaded. The windows end on the next
 * Period's last day when it has a Plan, and otherwise on the Current Period's.
 */
export async function loadCashWindows(
  db: PartnerDb,
  {
    today,
    current,
    expectedBalance,
    currentItems,
  }: {
    today: CalendarDate;
    current: Period;
    expectedBalance: Centavos;
    currentItems: PlanEntry[];
  },
): Promise<CashWindows<PlanEntry> | null> {
  const next = shiftPeriod(current, 1);
  const [nextItems, nextBudgets] = await Promise.all([listPlan(db, next), listBudgets(db, next)]);
  const items = [...currentItems, ...nextItems];
  if (!items.some((item) => !item.link)) return null;

  const nextHasPlan = nextItems.length > 0 || nextBudgets.length > 0;
  return cashWindows({
    today,
    expectedBalance,
    items,
    lastDay: lastDayOf(nextHasPlan ? next : current),
  });
}
