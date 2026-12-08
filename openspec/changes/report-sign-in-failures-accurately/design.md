# Design

## Context

`signIn` in `src/app/(auth)/entrar/actions.ts` calls `supabase.auth.signInWithPassword` and turns any `error` into `messages.signInFailed`. The tests can only reach that Server Action through the browser (it needs request cookies and ends in `redirect`), so the decision about which message to show has no unit-test seam today.

supabase-js (auth-js 2.120) returns these errors from `signInWithPassword` (see `lib/fetch.js`, `handleError`):

| Situation | Error class | `status` |
|---|---|---|
| Fetch failed (server unreachable, DNS, connection refused) | `AuthRetryableFetchError` | 0 |
| 500–504, 520–530 | `AuthRetryableFetchError` | that status |
| Response body isn't JSON (other statuses) | `AuthUnknownError` | undefined |
| Any other HTTP error with a JSON body, including 400 `invalid_credentials`, 400 `email_not_confirmed`, 429 `over_request_rate_limit` | `AuthApiError` | the HTTP status |

All of them are exported from `@supabase/supabase-js`, together with the type guards `isAuthApiError` and `isAuthRetryableFetchError`.

## Goals / Non-Goals

**Goals:**
- Choosing the message becomes a pure function with a unit-test seam, tested with the real supabase-js error classes rather than hand-made look-alikes.
- One test drives real supabase-js against an address where nothing is listening, so the "unreachable" case is checked against the library's actual behaviour without stopping local Supabase.

**Non-Goals:**
- Testing the `signIn` Server Action directly outside the browser. The e2e suite already covers wrong credentials and a successful sign-in end to end.

## Decisions

**A pure `signInFailure(error: unknown): string` in `src/lib/auth/sign-in-failure.ts`.**
It returns the pt-BR message for a failed sign-in, and logs (`console.error`) the errors it reports as unexpected. `signIn` keeps its empty-field check and calls it as `if (error) return { error: signInFailure(error) }`. It lives in its own file, not in `src/lib/auth/actions.ts`, because that file is `"use server"` and may only export async Server Actions.
- *Alternative:* inline the branching in the action. Rejected: it leaves no seam to test the 429 and unconfirmed-email cases, which can't easily be produced against local Supabase.

**The classification rules**, in order:
1. `isAuthApiError(error) && error.status === 429` → `messages.signInRateLimited` (new key: "Muitas tentativas. Aguarde alguns minutos e tente novamente.").
2. `isAuthApiError(error) && 400 <= error.status < 500` → `messages.signInFailed`. That covers every client-side refusal, `invalid_credentials` and `email_not_confirmed` included, so none of them can reveal whether an account exists.
3. Anything else → log it, return `messages.unexpected`.

It checks the class and status rather than a list of `code`s, because any 4xx about the request is safe to report as wrong credentials, and naming specific codes would let a new GoTrue code slip through to `unexpected` or, worse, get a message of its own.
- *Alternative:* go by `error.code`. Rejected for the reason above. `code` is also optional on older GoTrue responses.

**Two kinds of test.**
- Unit (`src/lib/auth/sign-in-failure.test.ts`): constructs `AuthApiError` with 400 `invalid_credentials`, 400 `email_not_confirmed` and 429, `AuthRetryableFetchError` with 0 and 503, `AuthUnknownError` and a plain `Error`. Each asserts the message, and that `console.error` was called only for the unexpected ones (spy on it).
- Integration (`tests/integration/sign-in-failure.test.ts`): `createClient` from supabase-js pointed at `http://127.0.0.1:1`, calls `signInWithPassword`, and asserts `signInFailure(error)` is `messages.unexpected`. This is the acceptance test for "auth server unreachable" and also guards against a supabase-js upgrade changing what an outage looks like. It lives in the integration project because it does real network I/O, even though it needs no running Supabase.

## Risks / Trade-offs

- [Supabase-js changes the error shape for an outage in a future version] → The integration test fails on upgrade instead of silently showing wrong credentials again.
- [A 4xx that the Partner didn't cause, such as a misconfigured anon key (401), shows "E-mail ou senha incorretos"] → Accepted: it's a deploy bug noticed straight away, and treating every 4xx alike keeps the no-email-disclosure guarantee simple. Reconsider if it ever happens in practice.
- [Logging the error could log the email] → Only the error object is logged, never the form data. supabase-js errors carry no request body.

## Migration Plan

None. No data or config changes. A rollback is reverting the commit.
