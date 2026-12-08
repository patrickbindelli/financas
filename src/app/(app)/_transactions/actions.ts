"use server";

import { refresh } from "next/cache";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import {
  createTransaction,
  deleteTransaction,
  type TransactionInput,
  updateTransaction,
} from "@/lib/transactions/transactions";

export async function createTransactionAction(values: TransactionInput) {
  const db = await createSupabaseServerClient();
  const result = await createTransaction(db, values);
  if (result.ok) refresh();
  return result;
}

export async function updateTransactionAction(id: string, values: TransactionInput) {
  const db = await createSupabaseServerClient();
  const result = await updateTransaction(db, id, values);
  if (result.ok) refresh();
  return result;
}

export async function deleteTransactionAction(id: string) {
  const db = await createSupabaseServerClient();
  const result = await deleteTransaction(db, id);
  if (result.ok) refresh();
  return result;
}
