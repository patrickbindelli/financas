import { isAuthApiError } from "@supabase/supabase-js";

import { messages } from "@/lib/messages";

/**
 * The pt-BR message a Partner sees when signing in fails with `error`.
 *
 * Every other refusal of the request itself (a 4xx) gets the same message as
 * wrong credentials, so the form never reveals which emails have accounts.
 * Anything else is our problem, not the Partner's: it is logged and reported
 * as unexpected.
 */
export function signInFailure(error: unknown): string {
  // GoTrue limits sign-in per IP, so this says nothing about the account.
  if (isAuthApiError(error) && error.status === 429) {
    return messages.signInRateLimited;
  }
  if (isAuthApiError(error) && error.status >= 400 && error.status < 500) {
    return messages.signInFailed;
  }
  console.error("Sign-in failed for a reason other than the credentials", error);
  return messages.unexpected;
}
