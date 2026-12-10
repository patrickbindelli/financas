"use server";

import { refresh } from "next/cache";

import { withPartner } from "@/db/with-partner";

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

/** Refreshes the page once a write went through, and passes the result on. */
function done<R extends { ok: boolean }>(result: R): R {
  if (result.ok) refresh();
  return result;
}

export async function createReserveAction(values: ReserveInput) {
  return done(await withPartner((db) => createReserve(db, values)));
}

export async function updateReserveAction(id: string, values: ReserveInput) {
  return done(await withPartner((db) => updateReserve(db, id, values)));
}

export async function archiveReserveAction(id: string) {
  return done(await withPartner((db) => archiveReserve(db, id)));
}

export async function restoreReserveAction(id: string) {
  return done(await withPartner((db) => restoreReserve(db, id)));
}

export async function recordAdjustmentAction(reserveId: string, values: AdjustmentInput) {
  return done(await withPartner((db) => recordAdjustment(db, reserveId, values)));
}

export async function updateAdjustmentAction(id: string, values: AdjustmentEditInput) {
  return done(await withPartner((db) => updateAdjustment(db, id, values)));
}

export async function deleteAdjustmentAction(id: string) {
  return done(await withPartner((db) => deleteAdjustment(db, id)));
}
