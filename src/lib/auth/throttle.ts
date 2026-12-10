import { and, count, eq, gte, lt, sql } from "drizzle-orm";

import type { AppDatabase } from "@/db/partner";
import { signInAttempts } from "@/db/schema";

/** Failed sign-ins from one address that refuse the next attempt. */
const MAX_FAILURES = 10;
/** How long a failure counts. */
const WINDOW_MS = 10 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Counts a sign-in attempt from `ip` before the password is checked, and
 * returns its id, or null when the address is already refused. Checking and
 * counting happen under one lock per address, so simultaneous attempts can't
 * all pass the check before any of them is counted.
 *
 * An attempt counts as a failure until `clearFailures` (it succeeded) or
 * `releaseAttempt` (it failed for a reason other than the credentials).
 */
export async function reserveAttempt(
  db: AppDatabase,
  ip: string,
  now = new Date(),
): Promise<string | null> {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`sign-in:${ip}`}))`);
    await tx
      .delete(signInAttempts)
      .where(lt(signInAttempts.attemptedAt, new Date(now.getTime() - DAY_MS)));
    const since = new Date(now.getTime() - WINDOW_MS);
    const [{ failures }] = await tx
      .select({ failures: count() })
      .from(signInAttempts)
      .where(and(eq(signInAttempts.ip, ip), gte(signInAttempts.attemptedAt, since)));
    if (failures >= MAX_FAILURES) return null;
    const [attempt] = await tx
      .insert(signInAttempts)
      .values({ ip, attemptedAt: now })
      .returning({ id: signInAttempts.id });
    return attempt.id;
  });
}

/** Stops counting an attempt that failed for a reason other than the credentials. */
export async function releaseAttempt(db: AppDatabase, id: string) {
  await db.delete(signInAttempts).where(eq(signInAttempts.id, id));
}

/** Forgets the failures from `ip`, after it signs in. */
export async function clearFailures(db: AppDatabase, ip: string) {
  await db.delete(signInAttempts).where(eq(signInAttempts.ip, ip));
}

/**
 * The address a sign-in comes from: the last `X-Forwarded-For` hop, which
 * Coolify's proxy appends, so a client can't pick its own bucket by sending
 * the header itself. With no header (dev, tests) every attempt shares "local".
 */
export function clientIp(headers: Headers): string {
  const hops = headers.get("x-forwarded-for")?.split(",").map((hop) => hop.trim()).filter(Boolean);
  return hops?.at(-1) ?? "local";
}
