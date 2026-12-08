import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";

import { messages } from "@/lib/messages";

import {
  CATEGORY_COLORS,
  CATEGORY_ICON_KEYS,
  type CategoryColor,
  type CategoryIcon,
} from "./appearance";

export const CATEGORY_KINDS = ["fixed", "variable"] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

export type Category = {
  id: string;
  name: string;
  kind: CategoryKind;
  isCardBill: boolean;
  archivedAt: string | null;
  color: CategoryColor;
  icon: CategoryIcon;
};

export type CategoryResult =
  | { ok: true; category: Category }
  | { ok: false; error: string };

type Row = {
  id: string;
  name: string;
  kind: CategoryKind;
  is_card_bill: boolean;
  archived_at: string | null;
  color: CategoryColor;
  icon: CategoryIcon;
};

const COLUMNS = "id, name, kind, is_card_bill, archived_at, color, icon";

const toCategory = (row: Row): Category => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  isCardBill: row.is_card_bill,
  archivedAt: row.archived_at,
  color: row.color,
  icon: row.icon,
});

const input = z.object({
  name: z.string().trim().min(1, messages.categoryNameRequired).max(60),
  kind: z.enum(CATEGORY_KINDS),
  color: z.enum(CATEGORY_COLORS, messages.categoryColorRequired),
  icon: z.enum(CATEGORY_ICON_KEYS as [CategoryIcon, ...CategoryIcon[]], messages.categoryIconRequired),
});

export type CategoryInput = z.input<typeof input>;

/** Active and archived Categories, each sorted by name. */
export async function listCategories(db: SupabaseClient) {
  const { data, error } = await db
    .from("categories")
    .select(COLUMNS)
    .order("name")
    .returns<Row[]>();
  if (error) throw error;
  const categories = data.map(toCategory);
  return {
    active: categories.filter((c) => c.archivedAt === null),
    archived: categories.filter((c) => c.archivedAt !== null),
  };
}

type DbError = { code?: string; message?: string };

/** Turns a database refusal into the pt-BR message a Partner should see. */
function failure(
  error: DbError,
  nameClash: string = messages.categoryNameInUse,
): { ok: false; error: string } {
  if (error.code === "23505") return { ok: false, error: nameClash };
  if (error.code === "23514") return { ok: false, error: messages.categoryProtected };
  console.error("Category change refused by the database", error);
  return { ok: false, error: messages.unexpected };
}

function validate(values: CategoryInput) {
  const parsed = input.safeParse(values);
  if (parsed.success) return { ok: true as const, values: parsed.data };
  return { ok: false as const, error: parsed.error.issues[0].message };
}

export async function createCategory(
  db: SupabaseClient,
  values: CategoryInput,
): Promise<CategoryResult> {
  const valid = validate(values);
  if (!valid.ok) return valid;
  const { data, error } = await db
    .from("categories")
    .insert(valid.values)
    .select(COLUMNS)
    .single<Row>();
  if (error) return failure(error);
  return { ok: true, category: toCategory(data) };
}

/** Renames a Category, or changes its Kind, colour or icon. */
export async function updateCategory(
  db: SupabaseClient,
  id: string,
  values: CategoryInput,
): Promise<CategoryResult> {
  const valid = validate(values);
  if (!valid.ok) return valid;
  const { data, error } = await db
    .from("categories")
    .update(valid.values)
    .eq("id", id)
    .select(COLUMNS)
    .single<Row>();
  if (error) return failure(error);
  return { ok: true, category: toCategory(data) };
}

async function setArchived(
  db: SupabaseClient,
  id: string,
  archivedAt: string | null,
  nameClash?: string,
): Promise<CategoryResult> {
  const { data, error } = await db
    .from("categories")
    .update({ archived_at: archivedAt })
    .eq("id", id)
    .select(COLUMNS)
    .single<Row>();
  if (error) return failure(error, nameClash);
  return { ok: true, category: toCategory(data) };
}

/** Hides a Category from new Expenses while keeping its history. */
export function archiveCategory(db: SupabaseClient, id: string) {
  return setArchived(db, id, new Date().toISOString());
}

/** Makes an archived Category active again, with its previous Kind. */
export function restoreCategory(db: SupabaseClient, id: string) {
  return setArchived(db, id, null, messages.categoryRestoreNameClash);
}
