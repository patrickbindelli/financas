import { hashPassword } from "better-auth/crypto";
import { and, count, eq, sql } from "drizzle-orm";

import type { AppDatabase } from "@/db/partner";
import { account, partners, session, user } from "@/db/schema";
import { messages } from "@/lib/messages";

export type AccountResult<T = object> = ({ ok: true } & T) | { ok: false; error: string };

export type NewPartner = {
  email: string;
  /** The display name the app shows. */
  name: string;
  password: string;
  /** A fixed id, for the local seed. Left out, the database makes one. */
  id?: string;
};

/**
 * Creates an account and its Partner. Run on the server during setup
 * (`pnpm partner:create`), never through the app.
 */
export async function createPartner(
  db: AppDatabase,
  { email, name, password, id }: NewPartner,
): Promise<AccountResult<{ id: string }>> {
  const hash = await hashPassword(password);
  return db.transaction(async (tx) => {
    // Locked so two setups at once can't both see room for one more.
    await tx.execute(sql`lock table ${partners} in exclusive mode`);
    const [{ existing }] = await tx.select({ existing: count() }).from(partners);
    if (existing >= 2) return { ok: false as const, error: messages.partnerLimitReached };

    const [created] = await tx
      .insert(user)
      .values({ ...(id && { id }), email: email.trim().toLowerCase(), name: name.trim() })
      .returning({ id: user.id });
    // Better Auth's email-and-password account: its id is the user's.
    await tx.insert(account).values({
      userId: created.id,
      accountId: created.id,
      providerId: "credential",
      password: hash,
    });
    // The colour not yet taken is given by the database.
    await tx
      .insert(partners)
      .values({ userId: created.id, displayName: name.trim(), avatarColor: sql`null` });
    return { ok: true as const, id: created.id };
  });
}

/**
 * Sets a Partner's password and ends every session they have, on every
 * device. Run on the server (`pnpm partner:set-password`): the app has no way
 * to reset a password.
 */
export async function setPartnerPassword(
  db: AppDatabase,
  email: string,
  password: string,
): Promise<AccountResult> {
  const hash = await hashPassword(password);
  const address = email.trim().toLowerCase();
  return db.transaction(async (tx) => {
    const [found] = await tx.select({ id: user.id }).from(user).where(eq(user.email, address));
    if (!found) return { ok: false as const, error: messages.noAccountWithEmail(address) };
    await tx
      .update(account)
      .set({ password: hash, updatedAt: new Date() })
      .where(and(eq(account.userId, found.id), eq(account.providerId, "credential")));
    await tx.delete(session).where(eq(session.userId, found.id));
    return { ok: true as const };
  });
}
