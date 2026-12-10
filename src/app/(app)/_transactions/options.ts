import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { currentPeriod, today } from "@/lib/dates/dates";
import { getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import { getPlannedItem, isEditable } from "@/lib/plan/plan";
import { listReserves } from "@/lib/reserves/reserves";
import {
  categoriesByUse,
  listDescriptionSuggestions,
  listPartners,
} from "@/lib/transactions/transactions";

import { type DraftPreset, planPreset, plannedItemFrom } from "./preset";
import type { FormOptions } from "./use-transaction-draft";

/**
 * What the Transaction form offers, or null while there is no Opening balance
 * (no Transaction can be recorded until there is one).
 */
export async function loadFormOptions(db: SupabaseClient): Promise<FormOptions | null> {
  const [opening, categories, reserves, partners, suggestions, claims] = await Promise.all([
    getOpeningBalance(db),
    categoriesByUse(db),
    listReserves(db),
    listPartners(db),
    listDescriptionSuggestions(db),
    db.auth.getClaims(),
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
    partnerId: claims.data?.claims.sub ?? partners[0]?.id ?? "",
    today: today(),
    openingDate: opening.date,
  };
}

/**
 * The preset for `?plano=<id>`: the Planned item's, while it is pending in an
 * editable Plan. Anything else presets nothing.
 */
export async function loadPlanPreset(
  db: SupabaseClient,
  plano: string | string[] | null | undefined,
): Promise<DraftPreset | undefined> {
  const id = plannedItemFrom(plano);
  if (!id) return undefined;
  const item = await getPlannedItem(db, id);
  if (!item || item.link || !isEditable(item.period, currentPeriod())) return undefined;
  return planPreset(item);
}
