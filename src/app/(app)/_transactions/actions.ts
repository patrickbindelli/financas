"use server";

import { refresh } from "next/cache";

import { withPartner } from "@/db/with-partner";

import {
  createTransaction,
  deleteTransaction,
  type TransactionInput,
  updateTransaction,
} from "@/lib/transactions/transactions";

export async function createTransactionAction(values: TransactionInput) {
  const result = await withPartner((db) => createTransaction(db, values));
  if (result.ok) refresh();
  return result;
}

export async function updateTransactionAction(id: string, values: TransactionInput) {
  const result = await withPartner((db) => updateTransaction(db, id, values));
  if (result.ok) refresh();
  return result;
}

export async function deleteTransactionAction(id: string) {
  const result = await withPartner((db) => deleteTransaction(db, id));
  if (result.ok) refresh();
  return result;
}
