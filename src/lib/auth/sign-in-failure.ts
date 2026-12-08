import { isAuthApiError } from "@supabase/supabase-js";

import { messages } from "@/lib/messages";

/** Rejections of the API key or JWT, not of the account: our problem. */
const NOT_ABOUT_THE_ACCOUNT = [401, 403];

/**
 * The pt-BR message a Partner sees when signing in fails with `error`.
 *
 * Every refusal of the account itself (wrong password, unknown or unconfirmed
 * email) gets the same message, so the form never reveals which emails have
 * accounts. Anything the Partner didn't cause is logged and reported as
 * unexpected.
 */
export function signInFailure(error: unknown): string {
  if (isAuthApiError(error)) {
    // GoTrue limits sign-in per IP, so this says nothing about the account.
    if (error.status === 429) return messages.signInRateLimited;
    const refusedByClient = error.status >= 400 && error.status < 500;
    if (refusedByClient && !NOT_ABOUT_THE_ACCOUNT.includes(error.status)) {
      return messages.signInFailed;
    }
  }
  console.error("Sign-in failed for a reason other than the credentials", error);
  return messages.unexpected;
}
