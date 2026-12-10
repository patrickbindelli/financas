import { APIError } from "better-auth/api";

import { messages } from "@/lib/messages";

/**
 * The pt-BR message a Partner sees when signing in fails with `error`.
 *
 * Every refusal of the account itself (wrong password, unknown email, an
 * account that can't sign in) gets the same message, so the form never reveals
 * which emails have accounts. Anything the Partner didn't cause is logged and
 * reported as unexpected.
 */
export function signInFailure(error: unknown): string {
  if (error instanceof APIError) {
    // Limits apply per address, so this says nothing about the account.
    if (error.statusCode === 429) return messages.signInRateLimited;
    if (error.statusCode >= 400 && error.statusCode < 500) return messages.signInFailed;
  }
  console.error("Sign-in failed for a reason other than the credentials", error);
  return messages.unexpected;
}
