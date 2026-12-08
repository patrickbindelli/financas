"use server";

import { refresh } from "next/cache";

import {
  type OpeningBalanceInput,
  setOpeningBalance,
} from "@/lib/opening-balance/opening-balance";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function saveOpeningBalanceAction(values: OpeningBalanceInput) {
  const db = await createSupabaseServerClient();
  const result = await setOpeningBalance(db, values);
  if (result.ok) refresh();
  return result;
}
