"use server";

import { refresh } from "next/cache";

import { withPartner } from "@/db/with-partner";

import {
  archiveCategory,
  type CategoryInput,
  type CategoryResult,
  createCategory,
  restoreCategory,
  updateCategory,
} from "@/lib/categories/categories";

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
  return done(await withPartner((db) => createCategory(db, fields(formData))));
}

export async function updateCategoryAction(
  _previous: CategoryFormState,
  formData: FormData,
): Promise<CategoryFormState> {
  const id = String(formData.get("id") ?? "");
  return done(await withPartner((db) => updateCategory(db, id, fields(formData))));
}

export async function archiveCategoryAction(id: string): Promise<CategoryFormState> {
  return done(await withPartner((db) => archiveCategory(db, id)));
}

export async function restoreCategoryAction(id: string): Promise<CategoryFormState> {
  return done(await withPartner((db) => restoreCategory(db, id)));
}
