"use server";

import { refresh } from "next/cache";

import { withPartner } from "@/db/with-partner";

import {
  type OpeningBalanceInput,
  setOpeningBalance,
} from "@/lib/opening-balance/opening-balance";

export async function saveOpeningBalanceAction(values: OpeningBalanceInput) {
  const result = await withPartner((db) => setOpeningBalance(db, values));
  if (result.ok) refresh();
  return result;
}
