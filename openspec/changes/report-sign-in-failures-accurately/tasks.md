# Tasks

## 1. Classify sign-in failures

- [x] 1.1 Write `src/lib/auth/sign-in-failure.test.ts` asserting that `signInFailure` returns `messages.signInFailed` for an `AuthApiError` with 400 `invalid_credentials` and with 400 `email_not_confirmed`, without calling `console.error` (spy). Add the `signInFailure` stub and watch it fail with `pnpm test:unit sign-in-failure`, then implement the 4xx rule and watch it pass
- [x] 1.2 Add the 429 case: an `AuthApiError` with status 429 and code `over_request_rate_limit` returns the new `messages.signInRateLimited` ("Muitas tentativas. Aguarde alguns minutos e tente novamente."). Watch it fail, add the key to `src/lib/messages.ts` and the rule, and watch it pass
- [x] 1.3 Add the unexpected cases: `AuthRetryableFetchError` with status 0 and with 503, `AuthUnknownError`, and a plain `Error` each return `messages.unexpected` and call `console.error` once with the error. Watch them fail, implement the fallback, and watch them pass

## 2. Unreachable auth server against real supabase-js

- [x] 2.1 Write `tests/integration/sign-in-failure.test.ts`: a supabase-js `createClient("http://127.0.0.1:1", <any anon key>)` calls `signInWithPassword` for `ana@financas.test`, and `signInFailure(error)` returns `messages.unexpected`. Verify with `pnpm test:integration sign-in-failure`. The test needs no running Supabase.

## 3. Wire it into sign-in

- [x] 3.1 In `src/app/(auth)/entrar/actions.ts`, replace `if (error) return { error: messages.signInFailed }` with `return { error: signInFailure(error) }`, and update the comment to say credential errors share one message so the form never reveals which emails exist. Keep the empty-field check as it is. Verify the existing "wrong credentials" and sign-in tests in `tests/e2e/access.spec.ts` still pass

## 4. Final checks

- [x] 4.1 Run `docker compose run --rm test` (lint, typecheck, unit, integration, e2e) and verify it passes
- [x] 4.2 With local Supabase stopped, start the app (`pnpm dev`, or the compose app service), sign in as `ana@financas.test` / `senha-de-teste`, and verify the form shows "Algo deu errado. Tente novamente." and the server log shows the error. Restart Supabase afterwards (`sg docker -c "pnpm exec supabase start"`)

## Workflow follow-up

- Run `/code-review` against this change's branch point, using `proposal.md` and `specs/partner-access/spec.md` as the Spec axis.
- Set the issue `.scratch/sign-in-errors/issues/01-outage-reported-as-wrong-password.md` to `Status: resolved`.
- Archive with `/openspec-archive-change`, which updates the "Sign in with email and password" requirement in `openspec/specs/partner-access/spec.md`.
