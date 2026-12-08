import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { today } from "@/lib/dates/dates";
import { getOpeningBalance } from "@/lib/opening-balance/opening-balance";
import { categoriesByUse, listEarners } from "@/lib/transactions/transactions";

import type { FormOptions } from "./transaction-form";

/**
 * What the Transaction form offers, or null while there is no Opening balance
 * (no Transaction can be recorded until there is one).
 */
export async function loadFormOptions(db: SupabaseClient): Promise<FormOptions | null> {
  const [opening, categories, earners, claims] = await Promise.all([
    getOpeningBalance(db),
    categoriesByUse(db),
    listEarners(db),
    db.auth.getClaims(),
  ]);
  if (!opening) return null;
  return {
    categories: categories.map((c) => ({ id: c.id, name: c.name, archived: false })),
    earners,
    partnerId: claims.data?.claims.sub ?? earners[0]?.id ?? "",
    today: today(),
    openingDate: opening.date,
  };
}
