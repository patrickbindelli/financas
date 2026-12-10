"use server";

import { refresh } from "next/cache";

import type { Period } from "@/lib/dates/dates";
import {
  type CopyInput,
  copyFromPrevious,
  createPlannedItem,
  deletePlannedItem,
  getPlannedItem,
  link,
  linkCandidates,
  type PlannedItemInput,
  recordPlannedItem,
  unlink,
  updatePlannedItem,
} from "@/lib/plan/plan";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Refreshes the page once a write went through, and passes the result on. */
function done<R extends { ok: boolean }>(result: R): R {
  if (result.ok) refresh();
  return result;
}

export async function createPlannedItemAction(period: Period, values: PlannedItemInput) {
  return done(await createPlannedItem(await createSupabaseServerClient(), period, values));
}

export async function updatePlannedItemAction(id: string, period: Period, values: PlannedItemInput) {
  return done(await updatePlannedItem(await createSupabaseServerClient(), id, period, values));
}

export async function deletePlannedItemAction(id: string) {
  return done(await deletePlannedItem(await createSupabaseServerClient(), id));
}

/** The recorded Transactions that could fulfil an item, for "Vincular". */
export async function linkCandidatesAction(itemId: string) {
  const db = await createSupabaseServerClient();
  const item = await getPlannedItem(db, itemId);
  return item ? linkCandidates(db, item) : [];
}

export async function linkAction(itemId: string, transactionId: string) {
  return done(await link(await createSupabaseServerClient(), itemId, transactionId));
}

export async function unlinkAction(itemId: string) {
  return done(await unlink(await createSupabaseServerClient(), itemId));
}

export async function copyFromPreviousAction(period: Period, choices: CopyInput[]) {
  return done(await copyFromPrevious(await createSupabaseServerClient(), period, choices));
}

export async function recordPlannedItemAction(itemId: string, values: { amount: string }) {
  return done(await recordPlannedItem(await createSupabaseServerClient(), itemId, values));
}
