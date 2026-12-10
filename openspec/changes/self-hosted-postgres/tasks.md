# Tasks

Only the seams in design.md › Test seams are driven with `/tdd`. Everything else is a port, checked by the existing tests once they're on the new stack. Until group 6, the Supabase stack still runs the old tests. Start it with `sg docker -c "pnpm exec supabase start"`, and start the compose Postgres with `sg docker -c "docker compose up -d postgres"`.

## 1. Database foundation

- [x] 1.1 Add `drizzle-orm`, `drizzle-kit`, `pg`, `@types/pg`, `better-auth`, `@electric-sql/pglite` and `tsx`. Add a `postgres:17` service to `compose.yaml` (named volume, healthcheck). Add `drizzle.config.ts` and the `db:generate`, `db:migrate` and `db:seed` scripts. Verify `pnpm install` succeeds and `docker compose up -d postgres` turns healthy.
- [x] 1.2 Write `src/db/schema.ts` reproducing every table, enum, check, unique and index from `supabase/migrations/`, with no RLS. Include Better Auth's `user`, `session` and `account` tables (uuid ids, design.md › Ids stay `uuid`) and `sign_in_attempts`. `partners.user_id` references `user.id`. Generate `drizzle/0000_baseline.sql`, and verify `pnpm db:migrate` applies it to the compose Postgres.
- [x] 1.3 Port every function and trigger into the custom migration `drizzle/0001_rules.sql`, in the original order. Add `public.acting_partner()`, replace the four `auth.*` references, switch the Plan window to `app.skip_plan_window`, and drop `security definer` (design.md › The acting Partner is a transaction setting). Put the default Categories in `0002_default_categories.sql`. Verify with `pnpm db:migrate` on a fresh volume, and that `grep -rn "auth\.\|security definer" drizzle/` finds nothing.
- [x] 1.4 Write `src/db/client.ts` (a `server-only` pool), `src/db/errors.ts` (`dbError`) and `runAsPartner` with its branded `PartnerDb` type in `src/db/partner.ts`. Write `tests/integration/db.ts`: a migrated PGlite per file, the seed Partners, `asPartner`, `resetLedger`, and a helper that sets `app.skip_plan_window`. Verify `pnpm typecheck`.
- [x] 1.5 With `/tdd`, write `tests/integration/acting-partner.test.ts` for the `runAsPartner` seam: the Recorder is the acting Partner, the default Spender follows the acting Partner, the Plan window applies unless skipped, and nothing leaks to the next transaction. Verify with `pnpm test:integration tests/integration/acting-partner.test.ts`

## 2. Domain modules on Drizzle

Each task rewrites one module's queries in Drizzle, taking a `PartnerDb`. Writes use `.returning()` and a nested `transaction()` (a savepoint), and `failure()` reads `dbError()`. The matching `*.test.ts` and `*-db.test.ts` move onto `tests/integration/db.ts` with their assertions unchanged, except that the RLS and stranger cases go.

- [x] 2.1 `src/lib/categories` (categories and spending). Verify with `pnpm test:integration tests/integration/categories.test.ts tests/integration/categories-db.test.ts`
- [x] 2.2 `src/lib/opening-balance`. Verify with `pnpm test:integration tests/integration/opening-balance.test.ts`
- [x] 2.3 `src/lib/transactions` (including description suggestions). Verify with `pnpm test:integration tests/integration/transactions.test.ts tests/integration/transactions-db.test.ts`
- [x] 2.4 `src/lib/reserves`, with `record_balance_adjustment` called through `sql`. Verify with `pnpm test:integration tests/integration/reserves.test.ts tests/integration/reserves-db.test.ts`
- [x] 2.5 `src/lib/plan`. Verify with `pnpm test:integration tests/integration/plan.test.ts tests/integration/plan-db.test.ts`

## 3. Auth

- [x] 3.1 Write `src/lib/auth/auth.ts` with the Better Auth config from design.md › Auth (Drizzle adapter, sign-up disabled, 90-day sessions refreshed daily, uuid ids, `nextCookies()` last), and no `/api/auth` route. Add `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` and `DATABASE_URL` to the env schema and `.env.example`. Verify `pnpm typecheck`.
- [x] 3.2 With `/tdd`, write `sign_in_attempts` throttling (design.md › Sign-in throttling is ours) against PGlite: ten failures refuse the eleventh, a different IP is unaffected, the window expires, and a success clears the count. Verify with `pnpm test:integration tests/integration/sign-in-throttle.test.ts`
- [x] 3.3 With `/tdd`, rewrite `signInFailure()` and its unit test for Better Auth's `APIError` and database errors. Verify with `pnpm test:unit src/lib/auth`
- [x] 3.4 With `/tdd`, write `createPartner` and `setPartnerPassword` (design.md › Account scripts) against PGlite: a third Partner is refused, an unknown email changes nothing, a new password works and the old one doesn't, and sessions are deleted. Wire them into `scripts/partner.ts` behind `pnpm partner:create` and `pnpm partner:set-password`. Replace `sign-up.test.ts` with a check that `auth.api.signUpEmail` is refused. Verify with `pnpm test:integration tests/integration/partner-accounts.test.ts tests/integration/sign-up.test.ts`
- [x] 3.5 Write `scripts/seed.ts` (Ana and Bruno with the fixed ids and `senha-de-teste`, via `createPartner`) for `pnpm db:seed`. Verify that `pnpm db:migrate && pnpm db:seed` on a fresh compose volume leaves two Partners.

## 4. App wiring

- [x] 4.1 With `/tdd`, write `withPartner` (a session from `auth.api.getSession`, then `runAsPartner`) and its unit test: no session redirects to `/entrar` and never runs `fn`. Verify with `pnpm test:unit src/db`
- [x] 4.2 Switch every page and Server Action from `createSupabaseServerClient` to `withPartner`. Rewrite the sign-in and sign-out actions on `auth.api` with the throttle. Rewrite `src/proxy.ts` on `getSession`, forwarding its `Set-Cookie`, with `PUBLIC_PATHS = ["/entrar"]`. Verify `pnpm typecheck` and `grep -rn supabase src` finds nothing.
- [x] 4.3 Delete `/recuperar-senha`, `/redefinir-senha`, `/auth/confirm`, the "Esqueci minha senha" link in `sign-in-form.tsx`, `src/lib/site-url.ts` if nothing else uses it, and their messages. Delete `tests/e2e/password-recovery.spec.ts` and `tests/e2e/mailpit.ts`. Rewrite the admin helpers in `tests/e2e/helpers.ts` on `pg` with `DATABASE_URL`. Verify with `pnpm typecheck` and `pnpm test:e2e tests/e2e/access.spec.ts` against the compose Postgres.
- [x] 4.4 Rewrite `tests/integration/data-access.test.ts` for the new boundary: a write's Recorder comes from the acting Partner, and there are no anonymous or stranger cases. Verify with `pnpm test:integration tests/integration/data-access.test.ts`

## 5. Local stack, CI and production image

- [x] 5.1 Move `compose.yaml` to the default network: `app` and `test` depend on `postgres`, and `test` runs `pnpm db:migrate && pnpm db:seed && pnpm test:all`. Replace `.env.compose` with `DATABASE_URL=postgres://…@postgres:5432/financas` and Better Auth values. Drop `fileParallelism: false` and the `.env.local` dependency from the integration project. Drop Supabase's `SITE_URL` comment in `playwright.config.ts`. Verify that `docker compose up app` serves sign-in at http://localhost:3000.
- [x] 5.2 Update `.github/workflows/ci.yml`: drop the Supabase steps, point the migration guard at `drizzle/` (with `drizzle/meta/_journal.json` entries treated as append-only), and keep `docker compose run --rm test` as the single list of checks. Verify by reading the diff, then by the PR's CI run.
- [x] 5.3 Write `Dockerfile.prod` (design.md › Production image and deploy) with `output: "standalone"` in `next.config.ts`, `scripts/migrate.ts` and `scripts/partner.ts` compiled into the image, and `node scripts/migrate.js && node server.js` as its command. Verify that `docker build -f Dockerfile.prod .` succeeds and that the container, run with `DATABASE_URL` pointing at the compose Postgres, migrates and serves sign-in.
- [x] 5.4 Remove `supabase/`, `src/lib/supabase/`, the three Supabase packages and their `.env.example` entries. Rewrite `docs/setup.md`:
  - local setup on compose;
  - the account scripts;
  - the Coolify deploy: no public port on Postgres, env vars, nightly backups to Oracle Object Storage kept for 14 days;
  - a restore test;
  - the outside-connection check.

  Update `README.md` and `AGENTS.md`/`CLAUDE.md` wherever they mention Supabase or Vercel. Update the memory note about starting Supabase. Verify that `grep -rni "supabase\|vercel" --exclude-dir=node_modules --exclude-dir=openspec --exclude-dir=docs/adr .` finds nothing.

## 6. Integration checks

- [x] 6.1 Run the full suite once: `sg docker -c "docker compose run --rm test"` (lint, typecheck, unit, integration, build, e2e). Verify that it passes.
- [ ] 6.2 Deploy on Coolify following `docs/setup.md`: create both accounts with `partner:create`, sign in on a phone, check that a connection to Postgres from outside the server is refused, and do one backup and restore. Verify by those observations, reported to the user.

## Workflow follow-up

- After 6.2, shut down the Vercel project and the hosted Supabase project by hand.
- Review with `/code-review` from this change's branch point, then archive with `/openspec-archive-change`.
