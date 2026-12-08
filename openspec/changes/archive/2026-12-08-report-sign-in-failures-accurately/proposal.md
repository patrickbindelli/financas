# Proposal

## Why

When Supabase can't be reached, the sign-in form tells a Partner "E-mail ou senha incorretos", even when they typed the right password. They will probably retry or reset a password that was never wrong, while the real problem is on our side. The cause is that the sign-in Server Action turns every error into the wrong-credentials message (`.scratch/sign-in-errors/issues/01-outage-reported-as-wrong-password.md`).

## What Changes

- Credential problems still show "E-mail ou senha incorretos": an empty field, an unknown email, a wrong password, or any other client-side refusal that could reveal whether an account exists, such as an unconfirmed email. There is still one message for all of them.
- When the auth server rate-limits sign-in attempts (HTTP 429), the form shows a new pt-BR message telling the Partner to wait a few minutes and try again. GoTrue limits sign-in per IP, not per account, so this reveals nothing about which emails exist.
- Any other failure (the auth server unreachable, a 5xx, an error the code doesn't recognise) is logged on the server and shows the shared `messages.unexpected` ("Algo deu errado. Tente novamente."), following "Failures come back as results" in `CODING_STANDARDS.md`.
- A successful sign-in is unchanged: it redirects to the safe `next` path.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `partner-access`: the "Sign in with email and password" requirement now says which failures show the wrong-credentials message, and adds scenarios for rate limiting and for the auth server being unavailable.

## Impact

- `src/app/(auth)/entrar/actions.ts`: the `signIn` Server Action. Its signature and return shape (`SignInState`) don't change; only which message goes in `error` does.
- `src/lib/messages.ts`: one new key for the rate-limit message.
- New: a small function in `src/lib/auth/` that maps a sign-in error to the message a Partner sees, plus unit and integration tests.
- No database, migration, dependency or Supabase config change. ADRs 0001–0003 are unaffected.
- Out of scope: the password-reset flows, Supabase rate-limit settings, and any client-side retry or backoff.
