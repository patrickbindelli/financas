"use server";

import { refresh } from "next/cache";

import { withPartner } from "@/db/with-partner";

import type { Period } from "@/lib/dates/dates";
import {
  type BudgetInput,
  type CopyInput,
  copyFromPrevious,
  createBudget,
  createPlannedItem,
  deleteBudget,
  deletePlannedItem,
  getPlannedItem,
  link,
  linkCandidates,
  type PlannedItemInput,
  recordPlannedItem,
  unlink,
  updateBudget,
  updatePlannedItem,
} from "@/lib/plan/plan";

/** Refreshes the page once a write went through, and passes the result on. */
function done<R extends { ok: boolean }>(result: R): R {
  if (result.ok) refresh();
  return result;
}

export async function createPlannedItemAction(period: Period, values: PlannedItemInput) {
  return done(await withPartner((db) => createPlannedItem(db, period, values)));
}

export async function updatePlannedItemAction(id: string, period: Period, values: PlannedItemInput) {
  return done(await withPartner((db) => updatePlannedItem(db, id, period, values)));
}

export async function deletePlannedItemAction(id: string) {
  return done(await withPartner((db) => deletePlannedItem(db, id)));
}

/** The recorded Transactions that could fulfil an item, for "Vincular". */
export async function linkCandidatesAction(itemId: string) {
  return withPartner(async (db) => {
    const item = await getPlannedItem(db, itemId);
    return item ? linkCandidates(db, item) : [];
  });
}

export async function linkAction(itemId: string, transactionId: string) {
  return done(await withPartner((db) => link(db, itemId, transactionId)));
}

export async function unlinkAction(itemId: string) {
  return done(await withPartner((db) => unlink(db, itemId)));
}

export async function copyFromPreviousAction(period: Period, choices: CopyInput[]) {
  return done(await withPartner((db) => copyFromPrevious(db, period, choices)));
}

export async function recordPlannedItemAction(itemId: string, values: { amount: string }) {
  return done(await withPartner((db) => recordPlannedItem(db, itemId, values)));
}

export async function createBudgetAction(period: Period, values: BudgetInput) {
  return done(await withPartner((db) => createBudget(db, period, values)));
}

export async function updateBudgetAction(id: string, values: BudgetInput) {
  return done(await withPartner((db) => updateBudget(db, id, values)));
}

export async function deleteBudgetAction(id: string) {
  return done(await withPartner((db) => deleteBudget(db, id)));
}
