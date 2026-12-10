import { eq } from "drizzle-orm";
import { z } from "zod";

import { type DbError, dbError } from "@/db/errors";
import type { PartnerDb } from "@/db/partner";
import { categories } from "@/db/schema";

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

const COLUMNS = {
  id: categories.id,
  name: categories.name,
  kind: categories.kind,
  isCardBill: categories.isCardBill,
  archivedAt: categories.archivedAt,
  color: categories.color,
  icon: categories.icon,
};

type Row = Omit<Category, "color" | "icon"> & { color: string; icon: string };

const toCategory = (row: Row): Category => ({
  id: row.id,
  name: row.name,
  kind: row.kind,
  isCardBill: row.isCardBill,
  archivedAt: row.archivedAt,
  color: row.color as CategoryColor,
  icon: row.icon as CategoryIcon,
});

const input = z.object({
  name: z.string().trim().min(1, messages.categoryNameRequired).max(60),
  kind: z.enum(CATEGORY_KINDS),
  color: z.enum(CATEGORY_COLORS, messages.categoryColorRequired),
  icon: z.enum(CATEGORY_ICON_KEYS as [CategoryIcon, ...CategoryIcon[]], messages.categoryIconRequired),
});

export type CategoryInput = z.input<typeof input>;

/** Active and archived Categories, each sorted by name. */
export async function listCategories(db: PartnerDb) {
  const rows = await db.select(COLUMNS).from(categories).orderBy(categories.name);
  const all = rows.map(toCategory);
  return {
    active: all.filter((c) => c.archivedAt === null),
    archived: all.filter((c) => c.archivedAt !== null),
  };
}

/** Turns a database refusal into the pt-BR message a Partner should see. */
function failure(
  error: DbError,
  nameClash: string = messages.categoryNameInUse,
): { ok: false; error: string } {
  if (error.code === "23505") return { ok: false, error: nameClash };
  // A Budget in the Current or next Period keeps its Category Variable and active.
  if (error.message === "category_budgeted") return { ok: false, error: messages.categoryBudgeted };
  if (error.code === "23514") return { ok: false, error: messages.categoryProtected };
  console.error("Category change refused by the database", error);
  return { ok: false, error: messages.unexpected };
}

function validate(values: CategoryInput) {
  const parsed = input.safeParse(values);
  if (parsed.success) return { ok: true as const, values: parsed.data };
  return { ok: false as const, error: parsed.error.issues[0].message };
}

/**
 * Runs one write in a savepoint and returns the row the database stored. A
 * refusal rolls back only this write, so the request can still read after it.
 */
async function write(
  db: PartnerDb,
  query: (tx: PartnerDb) => Promise<Row[]>,
  nameClash?: string,
): Promise<CategoryResult> {
  try {
    const [row] = await db.transaction((tx) => query(tx as PartnerDb));
    // No row matched: the Category no longer exists.
    if (!row) return failure({ message: "category not found" }, nameClash);
    return { ok: true, category: toCategory(row) };
  } catch (error) {
    return failure(dbError(error), nameClash);
  }
}

export async function createCategory(
  db: PartnerDb,
  values: CategoryInput,
): Promise<CategoryResult> {
  const valid = validate(values);
  if (!valid.ok) return valid;
  return write(db, (tx) => tx.insert(categories).values(valid.values).returning(COLUMNS));
}

/** Renames a Category, or changes its Kind, colour or icon. */
export async function updateCategory(
  db: PartnerDb,
  id: string,
  values: CategoryInput,
): Promise<CategoryResult> {
  const valid = validate(values);
  if (!valid.ok) return valid;
  return write(db, (tx) =>
    tx.update(categories).set(valid.values).where(eq(categories.id, id)).returning(COLUMNS),
  );
}

function setArchived(
  db: PartnerDb,
  id: string,
  archivedAt: string | null,
  nameClash?: string,
): Promise<CategoryResult> {
  return write(
    db,
    (tx) => tx.update(categories).set({ archivedAt }).where(eq(categories.id, id)).returning(COLUMNS),
    nameClash,
  );
}

/** Hides a Category from new Expenses while keeping its history. */
export function archiveCategory(db: PartnerDb, id: string) {
  return setArchived(db, id, new Date().toISOString());
}

/** Makes an archived Category active again, with its previous Kind. */
export function restoreCategory(db: PartnerDb, id: string) {
  return setArchived(db, id, null, messages.categoryRestoreNameClash);
}
