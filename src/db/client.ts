import "server-only";

import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { serverEnv } from "@/lib/env";

import type { AppDatabase } from "./partner";
import * as schema from "./schema";
import { SerialClient } from "./serial-client";

// One pool per server process. Next's dev server reloads modules, so it is
// kept on globalThis rather than opened again on every change.
const globalForDb = globalThis as unknown as { financasDb?: AppDatabase };

/**
 * The app's database, opened on first use. Reach financial data through
 * `withPartner` (src/db/with-partner.ts), never this directly: the database
 * learns the acting Partner from the transaction it opens.
 */
export function appDb(): AppDatabase {
  if (!globalForDb.financasDb) {
    // SerialClient: pages start a request's queries at once on its one connection.
    const pool = new Pool({ connectionString: serverEnv().DATABASE_URL, Client: SerialClient });
    globalForDb.financasDb = drizzle(pool, { schema });
  }
  return globalForDb.financasDb;
}
