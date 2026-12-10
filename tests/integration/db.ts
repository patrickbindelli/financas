// A database of its own for each test file: PGlite (Postgres in WASM, in this
// process) with the real migrations from drizzle/ applied, and the two seed
// Partners. Vitest loads this module once per file, so files run in parallel.

import { PGlite } from "@electric-sql/pglite";
import { like, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/pglite";
import { migrate } from "drizzle-orm/pglite/migrator";

import { type DbError, dbError } from "@/db/errors";
import { type PartnerDb, runAsPartner } from "@/db/partner";
import * as schema from "@/db/schema";

/** The seed Partners' user ids, as Earners. */
export const partnerIds = {
  partnerA: "00000000-0000-4000-8000-00000000000a",
  partnerB: "00000000-0000-4000-8000-00000000000b",
} as const;

export type Who = keyof typeof partnerIds;

/**
 * The database itself, acting for nobody. For setup, cleanup and checks of
 * what was stored. A Transaction or Balance adjustment written here needs its
 * `created_by`, since there's no acting Partner to fill it in.
 */
export const db = drizzle(new PGlite(), { schema });
export type TestDb = typeof db;

await migrate(db, { migrationsFolder: "drizzle" });
await db.insert(schema.user).values([
  { id: partnerIds.partnerA, name: "Ana", email: "ana@financas.test" },
  { id: partnerIds.partnerB, name: "Bruno", email: "bruno@financas.test" },
]);
await db.insert(schema.partners).values([
  { userId: partnerIds.partnerA, displayName: "Ana", avatarColor: "teal" },
  { userId: partnerIds.partnerB, displayName: "Bruno", avatarColor: "amber" },
]);

/** Runs `fn` acting for a seed Partner, as `withPartner` does for a request. */
export function asPartner<T>(who: Who, fn: (db: PartnerDb) => Promise<T>): Promise<T> {
  return runAsPartner(db, partnerIds[who], fn);
}

/** Calls a domain function acting for a seed Partner: `run("partnerA", createCategory, input)`. */
export function run<A extends unknown[], R>(
  who: Who,
  fn: (db: PartnerDb, ...args: A) => Promise<R>,
  ...args: A
): Promise<R> {
  return asPartner(who, (db) => fn(db, ...args));
}

/**
 * Runs `fn` in a transaction where the Plan's editable window doesn't apply,
 * so setup can write Planned items in past Periods. Every other rule still
 * does. The app never sets this.
 */
export function withoutPlanWindow<T>(fn: (db: TestDb) => Promise<T>): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.skip_plan_window', 'on', true)`);
    return fn(tx as unknown as TestDb);
  });
}

/** Runs a query that may be refused: what it returned, or the database's refusal. */
export async function attempt<T>(
  query: () => Promise<T>,
): Promise<{ data: T; error: null } | { data: null; error: DbError }> {
  try {
    return { data: await query(), error: null };
  } catch (error) {
    return { data: null, error: dbError(error) };
  }
}

/** Categories created by tests are named "Teste …" and removed afterwards. */
export const TEST_PREFIX = "Teste";

export async function deleteTestCategories() {
  // Budgets, Transactions and Planned items refer to Categories, so they go first.
  await resetLedger();
  await db.delete(schema.categories).where(like(schema.categories.name, `${TEST_PREFIX}%`));
}

/**
 * Removes every Budget, Planned item, Transaction, Reserve and Balance adjustment, and
 * the Opening balance. A truncate fires no row triggers, so no rule about a
 * Reserve's balance or an archived Reserve gets in the way.
 */
export async function resetLedger() {
  await db.execute(
    sql`truncate public.budgets, public.planned_items, public.balance_adjustments, public.transactions, public.reserves, public.opening_balance`,
  );
}
