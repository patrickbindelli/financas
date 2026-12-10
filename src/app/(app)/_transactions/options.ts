import "server-only";

import type { PartnerDb } from "@/db/partner";
import type { ActingPartner } from "@/db/with-partner";
import { currentPeriod, today } from "@/lib/dates/dates";
import { getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import { getBudget, getPlannedItem, isEditable } from "@/lib/plan/plan";
import { listReserves } from "@/lib/reserves/reserves";
import {
  categoriesByUse,
  listDescriptionSuggestions,
  listPartners,
} from "@/lib/transactions/transactions";

import {
  budgetFrom,
  budgetPreset,
  type DraftPreset,
  planPreset,
  plannedItemFrom,
} from "./preset";
import type { FormOptions } from "./use-transaction-draft";

/**
 * What the Transaction form offers, or null while there is no Opening balance
 * (no Transaction can be recorded until there is one).
 */
export async function loadFormOptions(
  db: PartnerDb,
  partner: ActingPartner,
): Promise<FormOptions | null> {
  const [opening, categories, reserves, partners, suggestions] = await Promise.all([
    getOpeningBalance(db),
    categoriesByUse(db),
    listReserves(db),
    listPartners(db),
    listDescriptionSuggestions(db),
  ]);
  if (!opening) return null;
  return {
    categories: categories.map(({ id, name, kind, isCardBill, color, icon }) => ({
      id,
      name,
      kind,
      isCardBill,
      color,
      icon,
    })),
    reserves: reserves.active.map(({ id, name, color, icon }) => ({ id, name, color, icon })),
    partners,
    suggestions,
    partnerId: partner.id,
    today: today(),
    openingDate: opening.date,
  };
}

/**
 * The preset for `?plano=<id>`: the Planned item's, while it is pending in an
 * editable Plan. Anything else presets nothing.
 */
export async function loadPlanPreset(
  db: PartnerDb,
  plano: string | string[] | null | undefined,
): Promise<DraftPreset | undefined> {
  const id = plannedItemFrom(plano);
  if (!id) return undefined;
  const item = await getPlannedItem(db, id);
  if (!item || item.link || !isEditable(item.period, currentPeriod())) return undefined;
  return planPreset(item);
}

/**
 * The preset for `?orcamento=<id>`: an Expense in the Budget's Category and
 * Period, while the Budget exists in an editable Plan and its Category is
 * active. Anything else presets nothing, which opens a blank Expense.
 */
export async function loadBudgetPreset(
  db: PartnerDb,
  orcamento: string | string[] | null | undefined,
): Promise<DraftPreset | undefined> {
  const id = budgetFrom(orcamento);
  if (!id) return undefined;
  const budget = await getBudget(db, id);
  if (!budget || budget.category.archived || !isEditable(budget.period, currentPeriod())) {
    return undefined;
  }
  return budgetPreset(budget);
}
