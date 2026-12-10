"use server";

import { refresh } from "next/cache";

import {
  archiveCategory,
  type CategoryInput,
  type CategoryResult,
  createCategory,
  restoreCategory,
  updateCategory,
} from "@/lib/categories/categories";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type CategoryFormState = { ok?: boolean; error?: string; id?: string };

const done = (result: CategoryResult): CategoryFormState => {
  if (!result.ok) return { error: result.error };
  refresh();
  return { ok: true, id: "category" in result ? result.category.id : undefined };
};

// Unchecked here: `createCategory` and `updateCategory` validate every field.
const fields = (formData: FormData) =>
  ({
    name: String(formData.get("name") ?? ""),
    kind: String(formData.get("kind") ?? ""),
    color: String(formData.get("color") ?? ""),
    icon: String(formData.get("icon") ?? ""),
  }) as CategoryInput;

export async function createCategoryAction(
  _previous: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const db = await createSupabaseServerClient();
  return done(await createCategory(db, fields(formData)));
}

export async function updateCategoryAction(
  _previous: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const db = await createSupabaseServerClient();
  const id = String(formData.get("id") ?? "");
  return done(await updateCategory(db, id, fields(formData)));
}

export async function archiveCategoryAction(id: string): Promise<CategoryFormState> {
  const db = await createSupabaseServerClient();
  return done(await archiveCategory(db, id));
}

export async function restoreCategoryAction(id: string): Promise<CategoryFormState> {
  const db = await createSupabaseServerClient();
  return done(await restoreCategory(db, id));
}
