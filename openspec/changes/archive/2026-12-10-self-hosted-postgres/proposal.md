# Proposal

## Why

We want to hold our own data on a server we control, not on a hosted service, and the setup must stay small enough for two people to maintain. Today the app depends on Supabase for Postgres, Auth, its data API and the emails it sends, and runs on Vercel. ADR 0005 records the decision to move everything onto our own Oracle server under Coolify. It supersedes ADR 0001's choice of Supabase and Vercel, and all of ADR 0003.

## What Changes

- **BREAKING** The app and a plain Postgres 17 run on our own server, deployed by Coolify from a production `Dockerfile`. Vercel and the hosted Supabase project are dropped. No data moves: the hosted project holds nothing we need, so the new database starts empty.
- **BREAKING** Better Auth replaces Supabase Auth, with its tables in the same database. Sign-in still uses email and password, and public sign-up stays impossible. Sessions last 90 days and are extended whenever the app is used.
- **BREAKING** Password recovery by email is removed: the `/recuperar-senha`, `/redefinir-senha` and `/auth/confirm` routes go, and the "Esqueci minha senha" link with them. A server-side script, `pnpm partner:set-password`, sets a Partner's password and ends all of their sessions. A similar script, `pnpm partner:create`, creates the two accounts during setup.
- **BREAKING** Every account is a Partner. Supabase allowed an account that wasn't a Partner (the "stranger"). That case no longer exists.
- Drizzle replaces `supabase-js`. A TypeScript schema holds the tables, and the existing PL/pgSQL rules (guards, balance checks, defaults, Plan links) move unchanged in behaviour into hand-written Drizzle migrations. The 12 Supabase migrations are squashed into one baseline, and `supabase/` is deleted.
- Row Level Security is dropped. The database is reachable only by the app, on Coolify's internal network. Every read and write goes through one gate in the app that requires a signed-in Partner, and the database learns the acting Partner from a per-transaction setting.
- Migrations run when the production container starts, and a failed migration stops the deploy.
- Locally, `compose.yaml` runs Postgres, the app and the test runner on an ordinary bridge network. The Supabase CLI and the host-network setup go. Integration tests run on PGlite (Postgres in WASM, in the Vitest process). Dev, build and e2e run on the compose Postgres. CI follows.
- `docs/setup.md` gains the Coolify deploy and nightly backups to Oracle Object Storage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `partner-access`: Accounts are created and passwords reset on the server, not by email. Every account is a Partner. Data protection moves from "enforced by the data store" to "reachable only through the app, which requires a signed-in Partner". The sign-in failure scenarios no longer mention an auth server or unconfirmed emails. Sessions persist for a stated period.

## Impact

- **Dependencies:** removes `@supabase/ssr`, `@supabase/supabase-js` and `supabase`. Adds `drizzle-orm`, `drizzle-kit`, `pg`, `better-auth` and `@electric-sql/pglite`.
- **Code:**
  - Every `src/lib/<module>` function takes a Drizzle handle instead of a `SupabaseClient`, and its error mapping reads `pg` errors.
  - `src/lib/supabase/` is replaced by `src/db/` and `src/lib/auth/`.
  - `src/proxy.ts`, the sign-in action, `sign-in-failure.ts`, and every page and action that calls `createSupabaseServerClient` change.
  - The recovery routes are deleted.
- **Database:**
  - All migrations are rewritten.
  - `auth.uid()` becomes the acting-Partner setting.
  - The Plan guard's `service_role` bypass becomes a setting that only test code sets.
  - `partners.user_id` references Better Auth's user table.
  - RLS policies are removed.
- **Tests:** integration tests move to PGlite. `data-access.test.ts` and `sign-up.test.ts` are rewritten for the new boundary. The e2e test `password-recovery.spec.ts` and `tests/e2e/mailpit.ts` are deleted, and the e2e helpers lose the Supabase admin client.
- **Infrastructure and docs:**
  - `compose.yaml`, the dev `Dockerfile`, a new production `Dockerfile`, `.env.example`, `.env.compose`, `.github/workflows/ci.yml` (its migration guard moves to the Drizzle folder) and `docs/setup.md` change.
  - The hosted Supabase project and the Vercel project are shut down by hand after cutover.
- **ADRs:** 0005 supersedes 0001 (in part) and 0003. Nothing in ADRs 0002 or 0004 conflicts.
