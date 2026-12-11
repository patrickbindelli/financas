# Setup

## Local development

You need Node 24, pnpm, and Docker, and your user must be able to run `docker` without sudo (be in the `docker` group, then log out and back in).

Everything runs in Docker Compose: Postgres 17, the app and the test runner. `docs/adr/0003-local-stack-in-docker-compose.md` and `docs/adr/0005-self-hosted-postgres-on-coolify.md` explain the choices.

### With Docker Compose

```bash
docker compose up app          # Postgres and the app at http://localhost:3000, reloads when you edit files
docker compose run --rm test   # migrate, seed, then lint, typecheck, unit, integration, build and e2e
```

No `.env.local` is needed: compose reads `.env.compose`, which holds fixed local values (never use them in production). The app and the runner reach Postgres as `postgres` on compose's network, and Postgres is also published on the host at `127.0.0.1:5432` for `pnpm db:*` and host-run tests. Dependencies, Next's cache and the database live in Docker volumes. After changing dependencies, the containers run `pnpm install` on start. The image holds Playwright's Chromium, so run `docker compose build` after upgrading `@playwright/test`, or the e2e tests won't find a matching browser. If something gets stuck, `docker compose down -v` clears the volumes, the database included.

The first time, and after `down -v`, create the tables and the two Partners:

```bash
docker compose up -d postgres
pnpm install
pnpm db:migrate
pnpm db:seed
```

### Without Docker Compose for the app

Postgres still runs in compose; the app runs on your machine.

```bash
docker compose up -d postgres
cp .env.example .env.local   # then set BETTER_AUTH_SECRET (`openssl rand -base64 32`)
pnpm db:migrate && pnpm db:seed
pnpm dev                     # http://localhost:3000
```

### Seed data

`pnpm db:seed` creates the two local Partners, both with password `senha-de-teste`:

- `ana@financas.test`
- `bruno@financas.test`

It leaves accounts that already exist alone, so it's safe to run again. Never run it against production.

For something to click through, `pnpm db:seed:demo` fills the ledger with about two months of simulated finances, dated relative to today: an Opening balance at the start of the Period two before the Current one, salaries, bills, Card bills, day-to-day Expenses, Reserves with Contributions and yields, and Plans with Budgets through the next Period. In the Current Period, bills due from today on are still pending and Condomínio is Late. It leaves a ledger that already has data alone; `pnpm db:seed:demo --reset` wipes the ledger (Budgets, Planned items, Transactions, Reserves, Balance adjustments, the Opening balance) and seeds it again. Accounts and Categories stay. The e2e tests reset the same database's ledger, so run it again after them.

### Changing the schema

Tables live in `src/db/schema.ts`. After changing it, run `pnpm db:generate` to write a migration into `drizzle/`, then `pnpm db:migrate`. Database rules (guards, checks, views) are PL/pgSQL in hand-written migrations: `pnpm exec drizzle-kit generate --custom --name <name>` makes an empty one. Never edit a migration that is on `main`: CI refuses it.

### Accounts

There is no sign-up and no password reset by email. Accounts are made on the server:

```bash
pnpm partner:create <email> <display name>   # asks for the password; refuses a third Partner
pnpm partner:set-password <email>            # asks for the new password and ends every session
```

These use `DATABASE_URL` from `.env.local`, so locally they act on the compose database.

### Checks

`pnpm install` turns on a pre-commit hook (`.githooks/pre-commit`) that runs lint, typecheck and the unit tests. CI runs everything on every PR (see below), and you can run them yourself, either all at once with `docker compose run --rm test` or `pnpm test:all`, or one at a time:

```bash
pnpm lint
pnpm typecheck          # generates Next's route types first
pnpm build
pnpm test:unit          # pure modules, next to the code
pnpm test:integration   # domain modules and database rules, each file on its own in-memory Postgres (PGlite)
pnpm test:e2e           # browser tests (desktop and mobile) against the compose Postgres, on :3100
```

Integration tests need nothing running. End-to-end tests need the compose Postgres migrated and seeded. Tests clean up the Categories they create (named "Teste …").

### CI

`.github/workflows/ci.yml` runs on every PR into `main` and every push to `main`. It checks that no migration already on `main` was edited, builds the compose image with its layers cached, and runs `docker compose run --rm test`, so it runs the same checks as a local run. It needs no secrets: it uses `.env.compose`. When it fails, Playwright's traces are attached to the run as the `playwright-traces` artifact.

Only a person can do these steps, once:

1. Push the workflow to `main` and let it run once, so GitHub knows the check.
2. In the repository's Settings → Rules (or Branches → branch protection) for `main`: require a pull request before merging, and require the **Checks** status check to pass. From then on, every change to `main` goes through a PR.

## Production

The app and its Postgres run on our Oracle server under Coolify, which builds the app from this repository with `Dockerfile.prod`, serves it over HTTPS and backs up the database. Do this once; only a person can, because it involves the server and its dashboards.

1. **Database**: in Coolify, add a PostgreSQL 17 resource.
   - Leave **"Make it publicly available" off**, now and always. The app is the only guard on the data: a published port would expose everything to whoever has the password.
   - Keep the password Coolify generates.
   - Backups: schedule a nightly backup to an S3-compatible destination on Oracle Object Storage (a Customer Secret Key on a bucket of its own), keeping 14 days.
2. **App**: add an application from this repository with the Dockerfile build pack and `Dockerfile.prod`, port 3000, and your domain. Set these environment variables:

   | Variable | Value |
   | --- | --- |
   | `DATABASE_URL` | the database resource's internal connection URL |
   | `BETTER_AUTH_SECRET` | `openssl rand -base64 32`, kept only here |
   | `BETTER_AUTH_URL` | the app's URL, e.g. `https://financas.example.com` |

   Deploy. The container applies any new migrations before starting the server, so a deploy is all a schema change needs.
3. **The two Partners**: in Coolify's terminal for the app container, once per Partner:
   ```bash
   node scripts/partner.js create <email> <display name>
   ```
   It asks for the password. To change a password later (there is no reset by email), run `node scripts/partner.js set-password <email>`; it also signs that Partner out everywhere.
4. **Check**: open the app's URL, sign in as each Partner, and open Categorias.
5. **Check that the database is unreachable from outside**: from a machine outside the server (your laptop, on mobile data or another network), this must fail to connect:
   ```bash
   psql "postgres://postgres@<server's public IP>:5432/postgres" -c 'select 1'
   ```
   Also check that the server's firewall and Oracle's security list don't open 5432.
6. **Test a restore**: once the first nightly backup exists, restore it in Coolify into a new scratch PostgreSQL resource, then compare row counts with production (in each database's terminal):
   ```sql
   select (select count(*) from transactions) as transactions,
          (select count(*) from planned_items) as planned_items,
          (select count(*) from reserves) as reserves,
          (select count(*) from "user") as accounts;
   ```
   Delete the scratch resource afterwards. Repeat now and then: a backup nobody has restored isn't known to work.
7. **Opening balance**: this is the first thing to do in the app. Until it is set, the home page shows only "Antes de começar: o saldo inicial", and no Transaction can be recorded. Enter what the joint account held on the day you start using the app, with that date. Turn on "Saldo negativo" if the account was overdrawn. Anything before that date is already in the amount and isn't recorded. Either Partner can change it later with "Alterar saldo inicial" on the home page.
8. **Install on your phones**: the app installs as "Finanças" and opens on quick-add (through sign-in first, if you're signed out). It needs a connection to save.
   - Android, in Chrome: open the app's URL, then ⋮ → "Instalar app" (on some versions, "Adicionar à tela inicial" → "Instalar").
   - iPhone, in Safari: open the app's URL, then Compartilhar → "Adicionar à Tela de Início" → "Adicionar". iOS never offers to install by itself.

To roll back, redeploy an earlier deployment in Coolify. It runs against the same database, so check first that no migration since then removed something the earlier build reads; if one did, restore the backup from before that deploy as well.
