import type { AppDatabase } from "@/db/partner";
import { messages } from "@/lib/messages";

import type { Auth } from "./config";
import { signInFailure } from "./sign-in-failure";
import { clearFailures, clientIp, releaseAttempt, reserveAttempt } from "./throttle";

export type SignInResult = { ok: true } | { ok: false; error: string };

/**
 * Signs a Partner in, at most ten failed attempts per address in ten minutes.
 * Never throws: every failure, the database's included, comes back as the
 * message the sign-in form shows. With `nextCookies()`, a success sets the
 * session cookie on the response.
 */
export async function signInThrottled(
  db: AppDatabase,
  auth: Auth,
  { email, password }: { email: string; password: string },
  headers: Headers,
): Promise<SignInResult> {
  const ip = clientIp(headers);
  let attempt: string | null = null;
  try {
    attempt = await reserveAttempt(db, ip);
    if (!attempt) return { ok: false, error: messages.signInRateLimited };
    await auth.api.signInEmail({ body: { email, password }, headers });
    await clearFailures(db, ip);
    return { ok: true };
  } catch (error) {
    const message = signInFailure(error);
    // Only wrong credentials count against the address.
    if (attempt && message !== messages.signInFailed) {
      await releaseAttempt(db, attempt).catch(() => {});
    }
    return { ok: false, error: message };
  }
}
