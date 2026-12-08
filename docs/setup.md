# Setup

## Local development

You need Node 24, pnpm, and Docker, and your user must be able to run `docker` without sudo (be in the `docker` group, then log out and back in).

Supabase always runs from the Supabase CLI. The app and the tests run either in Docker Compose or directly on your machine. `docs/adr/0003-local-stack-in-docker-compose.md` explains why Supabase is not in compose.

```bash
pnpm install
pnpm supabase start          # local Postgres, Auth and Mailpit in Docker (first run pulls images)
```

### With Docker Compose

```bash
docker compose up app          # http://localhost:3000, reloads when you edit files
docker compose run --rm test   # lint, typecheck, unit, integration, build and e2e
```

No `.env.local` is needed: compose reads `.env.compose`, which holds the Supabase CLI's fixed local keys. Both services use the host network (Linux, or Docker Desktop with host networking turned on), so they reach Supabase at `127.0.0.1:54321` as the host does. Dependencies and Next's cache live in Docker volumes. After changing dependencies, the containers run `pnpm install` on start. The image holds Playwright's Chromium, so run `docker compose build` after upgrading `@playwright/test`, or the e2e tests won't find a matching browser. If something gets stuck, run `docker compose down -v`, which clears the volumes.

Because of the host network, the containers take the same ports as running things directly: `app` uses :3000, so stop any host `pnpm dev` first, and `test` uses :3100, so don't run it alongside a host `pnpm test:e2e`.

### Without Docker Compose

```bash
cp .env.example .env.local   # then fill in the values below
pnpm dev                     # http://localhost:3000
```

Fill `.env.local` from `pnpm supabase status` (the values are also in `.env.compose`):

| Variable | Value from `supabase status` |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | `API_URL` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `PUBLISHABLE_KEY` |
| `SUPABASE_SECRET_KEY` | `SECRET_KEY` (tests only) |
| `MAILPIT_URL` | `MAILPIT_URL` (tests only) |

Also set `SITE_URL=http://localhost:3000`. Password-reset emails link to this address, so open the app there (not `127.0.0.1`) when testing a reset.

### Seed data and email

`pnpm supabase db reset` rebuilds the database from `supabase/migrations/` and loads `supabase/seed.sql`, which creates these local users (password `senha-de-teste`):

- `ana@financas.test`: Partner
- `bruno@financas.test`: Partner
- `estranho@financas.test`: has an account but isn't a Partner, to prove that an account alone is not enough

Local emails (password recovery) never leave your machine. Read them in Mailpit at http://127.0.0.1:54324.

### Checks

`pnpm install` turns on a pre-commit hook (`.githooks/pre-commit`) that runs lint, typecheck and the unit tests. The rest need Supabase running. CI runs them all on every PR (see below), and you can run them yourself, either all at once with `docker compose run --rm test` or `pnpm test:all`, or one at a time:

```bash
pnpm lint
pnpm typecheck          # generates Next's route types first
pnpm build
pnpm test:unit          # money and dates modules
pnpm test:integration   # database rules and the Category module, against local Supabase
pnpm test:e2e           # browser tests (desktop and mobile), starts its own dev server on :3100
```

Integration and end-to-end tests need the local Supabase stack running. Tests clean up the Categories they create (named "Teste …").

### CI

`.github/workflows/ci.yml` runs on every PR into `main` and every push to `main`. It starts Supabase from the CLI (without the services the app doesn't use), builds the compose image with its layers cached, and runs `docker compose run --rm test`, so it runs the same checks as a local run. It needs no secrets: it uses `.env.compose`. When it fails, Playwright's traces are attached to the run as the `playwright-traces` artifact.

Only a person can do these steps, once:

1. Push the workflow to `main` and let it run once, so GitHub knows the check.
2. In the repository's Settings → Rules (or Branches → branch protection) for `main`: require a pull request before merging, and require the **Checks** status check to pass. From then on, every change to `main` goes through a PR.

## Production

Do this once. Only a person can do it, because it involves creating accounts and copying keys between dashboards.

1. **Supabase project**: create a project at https://supabase.com/dashboard (free tier, region São Paulo `sa-east-1`).
   - Authentication → Sign In / Providers: turn **off** "Allow new users to sign up". Keep the Email provider on.
   - Authentication → Emails → "Reset password": set the subject to `Redefinir sua senha do Finanças` and the body to the contents of `supabase/templates/recovery.html`. The link must stay `{{ .RedirectTo }}?token_hash={{ .TokenHash }}&type=recovery`.
   - Authentication → URL Configuration: set Site URL to the Vercel URL, and add `https://<your-vercel-domain>/**` to Redirect URLs.
2. **Database**: link the project and apply the migrations (this also creates the default Categories):
   ```bash
   pnpm supabase login
   pnpm supabase link --project-ref <project-ref>
   pnpm supabase db push
   ```
   Never run `seed.sql` in production.
3. **The two Partners**: in Authentication → Users, use "Add user" → "Create new user" for each of you (email and password, auto-confirm). Then in the SQL editor:
   ```sql
   insert into public.partners (user_id, display_name)
   select id, '<Name>' from auth.users where email = '<email>';
   ```
   Run it once per Partner.
4. **Vercel**: import the repository, then set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (from the Supabase project's API settings) and `SITE_URL` (the production URL, e.g. `https://<your-vercel-domain>`) for Production, and deploy. Never set `SUPABASE_SECRET_KEY` in Vercel.
5. **Check**: open the Vercel URL, sign in as each Partner, and open Categorias.
6. **Opening balance**: this is the first thing to do in the app. Until it is set, the home page shows only "Antes de começar: o saldo inicial", and no Transaction can be recorded. Enter what the joint account held on the day you start using the app, with that date. Turn on "Saldo negativo" if the account was overdrawn. Anything before that date is already in the amount and isn't recorded. Either Partner can change it later with "Alterar saldo inicial" on the home page.
7. **Install on your phones**: the app installs as "Finanças" and opens on quick-add (through sign-in first, if you're signed out). It needs a connection to save.
   - Android, in Chrome: open the Vercel URL, then ⋮ → "Instalar app" (on some versions, "Adicionar à tela inicial" → "Instalar").
   - iPhone, in Safari: open the Vercel URL, then Compartilhar → "Adicionar à Tela de Início" → "Adicionar". iOS never offers to install by itself.

Supabase pauses free projects after about a week without use. If that happens, restore the project from the dashboard; no data is lost.

To roll back, redeploy the previous build from the Vercel dashboard.
