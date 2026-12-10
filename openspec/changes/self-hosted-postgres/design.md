# Design

## Context

See proposal.md for the motivation and ADR 0005 for the decision. Behaviour is in `specs/partner-access/spec.md`. Every other capability keeps its behaviour, and the existing integration tests are the evidence that it did.

What this change has to preserve:
- **Domain modules take a client.** Every `src/lib/<module>` function takes a `db: SupabaseClient` and returns `{ ok, error }`. Its `failure()` helper maps Postgres errors by `code` (`23505`) and by the message a guard raises (`plan_period_closed`, `reserve_negative_balance`…). It also maps PostgREST's `PGRST116` (no row). Pages and actions build the client with `createSupabaseServerClient()`. Integration tests pass a client signed in as a seed Partner.
- **Rules live in PL/pgSQL.** 15 guard, balance and default functions run as triggers, plus one RPC (`record_balance_adjustment`). Four places read Supabase's auth schema:
  - `auth.uid()` sets the Recorder (`created_by`) in `transactions_guard` and `balance_adjustments_guard`, and the default Spender.
  - `auth.uid()` in the RLS helper checks for a Partner.
  - `auth.role() <> 'service_role'` lets test setup write Planned items in past Periods.
  - `partners.user_id` references `auth.users`.
- **Sign-in failures stay honest.** `signInFailure()` sorts errors into wrong credentials, rate-limited and unexpected, using GoTrue status codes.
- **The proxy guards pages.** It runs on the Node.js runtime in Next 16 (`file-conventions/proxy.md`), so it can reach the database.
- **`CODING_STANDARDS.md` constraints apply:**
  - "A database rule covers every write path".
  - "Read back what the database decides". The PostgREST `.select()` after a write becomes Drizzle's `.returning()`.
  - "Failures come back as results".

## Goals / Non-Goals

**Goals:**
- The domain modules' behaviour, results and pt-BR messages don't change. Only the type of handle they take and the way their queries are written change.
- The database knows the acting Partner, so triggers keep setting the Recorder and the default Spender without trusting what the app sends.
- One gate decides "is there a signed-in Partner?" for every page and action.
- Integration tests run the real PL/pgSQL rules with no external database.

**Non-Goals:**
- Changing any table's shape or any rule. The baseline migration reproduces today's schema, minus RLS and Supabase's `auth` schema.
- Moving data from the hosted Supabase project.
- Multi-instance deployments. One app container, one Postgres.
- UI tests (CLAUDE.md › Testing). Existing e2e tests are updated only where the UI they cover changes (the recovery link).

## Decisions

### Layout: `src/db/` and a `drizzle/` folder
- **`src/db/schema.ts`** holds every table and enum, including Better Auth's tables: `user`, `session`, `account` and `verification`, generated with `@better-auth/cli generate` and then kept by hand.
- **`src/db/client.ts`** holds one `pg.Pool` and the Drizzle instance, and is `server-only`.
- **`drizzle.config.ts`** points migrations at `drizzle/`.
- **Migrations:**
  - `0000_baseline.sql` is generated from the schema.
  - `0001_rules.sql` is a `--custom` migration with every function and trigger, ported from `supabase/migrations/` in the same order.
  - `0002_default_categories.sql` is a custom migration with the default Categories.

  Later changes add migrations the same way: generated for tables, custom for rules.

*Alternative:* keep the 12 migrations and convert them one by one. Rejected: no database has them applied outside Supabase, and a squashed baseline is what a reader needs.

### Ids stay `uuid`
Better Auth is configured with `advanced.database.generateId: "uuid"`, and its `user.id` column is `uuid`. That keeps `partners.user_id` and every column that refers to it (`created_by`, `earner_id`, the Spender) unchanged. The fixed seed ids (`…0a`, `…0b`) keep working.

### The acting Partner is a transaction setting
- `public.acting_partner()` returns `nullif(current_setting('app.partner_id', true), '')::uuid`. It replaces each `auth.uid()`.
- The guards keep their `coalesce(acting_partner(), new.created_by)` shape. A write with no acting Partner, which only tests and scripts can make, falls back to what it sent.
- The Plan's `window_applies` becomes `coalesce(current_setting('app.skip_plan_window', true), '') <> 'on'`. Only the test helpers set it. App code has no path that sets it.
- `security definer` goes from every function. It existed only so a function could read past RLS, and there's no RLS now.

### One gate: `withPartner`
`src/db/partner.ts` exports:

```ts
type PartnerDb = /* Drizzle transaction */;
withPartner<T>(fn: (db: PartnerDb, partner: Partner) => Promise<T>): Promise<T>
```

1. It reads the session with `auth.api.getSession({ headers: await headers() })`. With no session, it `redirect("/entrar")`s.
2. It opens a Drizzle transaction, runs `select set_config('app.partner_id', $id, true)` (local to the transaction), and calls `fn`.

Pages and actions call `withPartner` instead of `createSupabaseServerClient`. Domain modules take a `PartnerDb` in place of a `SupabaseClient`. Because the setting is transaction-local, a pooled connection can't carry one request's Partner into the next.

Each domain-module write runs in a nested `db.transaction()`, which is a savepoint. A guard's exception then rolls back only that write, and the page can still read after it gets the `{ ok: false }` result. Without the savepoint, Postgres would abort the whole request's transaction.

*Alternatives:*
- Set the setting on each query. Rejected: easy to forget once, and that write would have no Recorder.
- Session-level `set` on a dedicated connection per request. Rejected: it leaks across the pool if a request throws before resetting.

### Errors: one `dbError()` helper
Drizzle wraps driver errors (`DrizzleQueryError` with a `cause`). `src/db/errors.ts` unwraps it to `{ code, message }` from `pg`'s `DatabaseError`. Each module's `failure()` keeps its tables of known messages. `PGRST116` is replaced by an empty `.returning()` array, meaning the row is gone.

### Auth: Better Auth, no public HTTP handler
`src/lib/auth/auth.ts` configures:
- the Drizzle adapter;
- `emailAndPassword: { enabled: true, disableSignUp: true }`;
- `session: { expiresIn: 90 days, updateAge: 1 day }`;
- `generateId: "uuid"`;
- the `nextCookies()` plugin, last in the list.

The app calls it only through `auth.api.*` from server code: sign-in and sign-out actions, `getSession` in the proxy and in `withPartner`. **No `/api/auth/[...all]` route is mounted.** Nothing in the app needs it, and leaving it out means there's no sign-up endpoint or any other auth endpoint to reach from outside. That's how the scenario "Sign-up attempted directly against the backend" is met, in addition to `disableSignUp`.

The proxy calls `getSession` and copies any `Set-Cookie` it returns, the daily session refresh, onto the response. It then redirects as it does today. `PUBLIC_PATHS` becomes `["/entrar"]`.

*Alternative:* mount the handler and use Better Auth's client in the browser. Rejected: more surface for no feature we use.

### Sign-in throttling is ours
Better Auth's rate limiter doesn't apply to server-side `auth.api` calls; its docs say rate limits only apply to client-initiated requests. The sign-in action therefore counts failed attempts in a `sign_in_attempts(ip, attempted_at)` table:
- 10 failures from one IP in 10 minutes refuse further attempts with `messages.signInRateLimited` until the window passes.
- A successful sign-in clears that IP's rows.
- Rows older than a day are deleted when new ones are written.

The client IP comes from the last `X-Forwarded-For` hop, which Coolify's Traefik sets. With no header it's `"local"`, so dev and tests share one bucket.

`signInFailure()` is rewritten around Better Auth's `APIError`:
- `401` / `INVALID_EMAIL_OR_PASSWORD`, and any other 4xx about the account, give `signInFailed`.
- A thrown `DatabaseError` or anything else gives `unexpected`, and is logged.

*Alternative:* call `auth.handler()` with a synthetic `Request`, just to get the built-in limiter. Rejected: it fakes an HTTP request to work around the library, and it needs the client IP passed in anyway.

### Account scripts
`scripts/partner.ts`, run with `node --experimental-strip-types` or `tsx`, provides:
- `pnpm partner:create <email> <display name>`: asks for the password on stdin and creates the Better Auth user plus its `partners` row. It refuses a third.
- `pnpm partner:set-password <email>`: sets the hash through Better Auth's password hasher and deletes every `session` row of that user.

In production they run in the app container through Coolify's terminal: `pnpm` won't be in the standalone image, so the image also ships `node scripts/partner.js` (see the Dockerfile below).

### Tests: PGlite with the real migrations
`tests/integration/db.ts` builds a PGlite instance per test file:
1. Apply `drizzle/` with Drizzle's PGlite migrator.
2. Insert the two seed Partners with fixed ids.
3. Return `asPartner(name, fn)`, which runs `fn` inside a transaction that sets `app.partner_id`, the same as `withPartner`, minus the session.

`resetLedger` truncates as before. `withPartner` and `asPartner` share one helper, `runAsPartner(db, partnerId, fn)`, so the setting logic exists once.

The `data-access` test becomes:
- every domain function reached through `withPartner` without a session redirects. This is a unit test with `getSession` stubbed.
- a write with an acting Partner gets that Partner as Recorder, whatever `created_by` it sends.

`sign-up.test.ts` becomes a check that `auth.api.signUpEmail` is refused. Tests of the stranger are deleted. Files can now run in parallel (one PGlite each), so `fileParallelism: false` goes.

### Local stack and CI
`compose.yaml` gets a `postgres:17` service with a named volume and a healthcheck. `app` and `test` depend on it and reach it at `postgres:5432` on the default bridge network. `network_mode: host` and `.env.compose`'s Supabase keys go. The `test` service runs `pnpm db:migrate && pnpm db:seed` before `pnpm test:all`.

Scripts:
- `db:generate` runs `drizzle-kit generate`.
- `db:migrate` runs `drizzle-kit migrate`.
- `db:seed` runs `tsx scripts/seed.ts`: the two Partners plus local data.

CI drops the Supabase start step. Its migration guard watches `drizzle/` instead of `supabase/migrations`, and checks `drizzle/meta/` for edits to journaled entries.

### Production image and deploy
`Dockerfile.prod` is a multi-stage build:
1. `pnpm build` with `output: "standalone"`.
2. A slim runtime holding `.next/standalone`, `drizzle/`, a compiled `scripts/migrate.js` (Drizzle's `migrate()` with `pg`) and `scripts/partner.js`.

Its command is `node scripts/migrate.js && node server.js`. Coolify builds it from the repo on the Oracle server, on arm64 or x86, whichever the instance is. Postgres is a Coolify database resource with no public port. Its connection string reaches the app as `DATABASE_URL`, with `BETTER_AUTH_SECRET` and `BETTER_AUTH_URL` beside it.

### Test seams
These are driven with `/tdd`. Everything else is a port, and the existing tests, moved onto PGlite, are its check.
- **`runAsPartner` and the rules ported to use `acting_partner()`** (integration, PGlite):
  - the Recorder is the acting Partner whatever `created_by` says;
  - the default Spender follows the acting Partner;
  - the Plan window applies unless `app.skip_plan_window` is set;
  - the setting doesn't leak to the next transaction on the same connection.
- **Sign-in throttle** (integration, PGlite): ten failures from one IP refuse the eleventh, other IPs are unaffected, the window expires, and a success clears the count.
- **`signInFailure()`** (unit): each class of error gives its message.
- **Account scripts' core functions**, `createPartner` and `setPartnerPassword` (integration, PGlite):
  - a third Partner is refused;
  - an unknown email changes nothing;
  - a new password works, the old one doesn't, and every session row is gone.
- **`withPartner` with no session redirects** (unit, `getSession` stubbed).

## Risks / Trade-offs

- **[Risk] The app is now the only guard on the data.** A Postgres port published by mistake would expose everything to whoever has the password. → `docs/setup.md` says never to enable "public port" on the Coolify resource. The DB password is generated by Coolify. The deploy checklist includes a connection attempt from outside that must fail.
- **[Risk] A domain function called outside `withPartner` writes with no Recorder.** → Domain functions only accept a `PartnerDb`, a type only `runAsPartner` produces (a branded type). The guards keep raising when `created_by` ends up null, as the `not null` columns already enforce.
- **[Risk] Porting 1,360 lines of SQL changes a rule silently.** → `0001_rules.sql` is a mechanical copy. The only edits are the four `auth.*` references, dropping `security definer` and dropping policies, each listed in the task. The existing `*-db.test.ts` files must pass unchanged in what they assert.
- **[Risk] PGlite differs from Postgres 17.** → PGlite is Postgres 17 compiled to WASM, so PL/pgSQL behaves the same. Concurrency differs: PGlite is single-connection, so lock-ordering races aren't exercised in integration tests. That's no worse than today, where tests ran files serially. e2e on real Postgres covers the app end to end.
- **[Trade-off] No password recovery by email.** A Partner locked out on holiday has to wait for whoever can reach the server, or reach it from a phone through Coolify's web terminal. Accepted in ADR 0005.
- **[Trade-off] Throttling per IP only.** Both Partners behind one home IP share a bucket. Ten failures in ten minutes is far above how often they mistype.
- **[Risk] Better Auth schema changes on upgrade.** → Its tables live in `schema.ts` like any other. An upgrade that needs new columns is a normal `db:generate` migration, checked in review.

## Migration Plan

1. Build and merge the change. CI passes on the compose Postgres and PGlite.
2. In Coolify:
   - create the Postgres 17 resource, with no public port and nightly backups to Oracle Object Storage kept for 14 days;
   - create the app from the repo with `Dockerfile.prod`, its env vars and the domain.
3. Deploy, so the migrations run on start. Run `partner:create` twice from the container terminal, sign in, and set the Opening balance.
4. Test a restore: restore last night's backup into a scratch database and check the row counts.
5. Delete the Vercel project and the hosted Supabase project.

Rollback: before step 5, the Vercel deployment still runs against hosted Supabase, so the app is still reachable there. After it, roll back by redeploying an earlier image in Coolify. Data stays in the same database.
