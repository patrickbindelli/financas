import { type ExtractTablesWithRelations, sql } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT, PgTransaction } from "drizzle-orm/pg-core";

import type * as schema from "./schema";

type Schema = typeof schema;

/** The app's database, through `pg` in the app or PGlite in tests. */
export type AppDatabase = PgDatabase<PgQueryResultHKT, Schema>;

type Transaction = PgTransaction<PgQueryResultHKT, Schema, ExtractTablesWithRelations<Schema>>;

declare const actingPartner: unique symbol;

/**
 * A transaction that acts for a Partner: the database reads them as the
 * Recorder and for the default Spender. Only `runAsPartner` makes one, so a
 * domain function can't be called with a handle that acts for nobody.
 */
export type PartnerDb = Transaction & { readonly [actingPartner]: true };

/**
 * Runs `fn` in a transaction acting for the Partner `partnerId`. The setting
 * is local to the transaction, so a pooled connection never carries it into
 * the next one.
 */
export function runAsPartner<T>(
  db: AppDatabase,
  partnerId: string,
  fn: (db: PartnerDb) => Promise<T>,
): Promise<T> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.partner_id', ${partnerId}, true)`);
    return fn(tx as PartnerDb);
  });
}
