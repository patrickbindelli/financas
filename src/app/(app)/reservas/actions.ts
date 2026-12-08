"use server";

import { refresh } from "next/cache";

import {
  type AdjustmentEditInput,
  type AdjustmentInput,
  archiveReserve,
  createReserve,
  deleteAdjustment,
  recordAdjustment,
  type ReserveInput,
  restoreReserve,
  updateAdjustment,
  updateReserve,
} from "@/lib/reserves/reserves";
import { createSupabaseServerClient } from "@/lib/supabase/server";

/** Refreshes the page once a write went through, and passes the result on. */
function done<R extends { ok: boolean }>(result: R): R {
  if (result.ok) refresh();
  return result;
}

export async function createReserveAction(values: ReserveInput) {
  return done(await createReserve(await createSupabaseServerClient(), values));
}

export async function updateReserveAction(id: string, values: ReserveInput) {
  return done(await updateReserve(await createSupabaseServerClient(), id, values));
}

export async function archiveReserveAction(id: string) {
  return done(await archiveReserve(await createSupabaseServerClient(), id));
}

export async function restoreReserveAction(id: string) {
  return done(await restoreReserve(await createSupabaseServerClient(), id));
}

export async function recordAdjustmentAction(reserveId: string, values: AdjustmentInput) {
  return done(await recordAdjustment(await createSupabaseServerClient(), reserveId, values));
}

export async function updateAdjustmentAction(id: string, values: AdjustmentEditInput) {
  return done(await updateAdjustment(await createSupabaseServerClient(), id, values));
}

export async function deleteAdjustmentAction(id: string) {
  return done(await deleteAdjustment(await createSupabaseServerClient(), id));
}
