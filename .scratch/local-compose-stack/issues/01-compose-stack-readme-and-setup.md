# Run the whole local stack and the tests from Docker Compose

Status: resolved

Decided in a grilling session on 2026-12-08. Read `docs/adr/0003-local-stack-in-docker-compose.md` first.

> **Superseded in part.** The scope changed during implementation: Supabase stays on the Supabase CLI, and compose runs only `app` and `test`. The Goal, Decisions and Docs sections below are the original plan. See the comment at the bottom and the ADR for what was built.

## Goal

On a machine with only Docker and git, `docker compose up` gives a working app at http://localhost:3000 with the seeded Partners. `docker compose run test` runs lint, typecheck, and the unit, integration and end-to-end tests. Nobody needs Node, the Supabase CLI or a hand-filled `.env.local`.

## Decisions

- **Supabase services**: a cut-down version of Supabase's self-hosting compose stack with only `db` (Postgres 17), `auth` (GoTrue), `rest` (PostgREST), `kong` (published on :54321) and `mailpit` (published on :54324). The app uses no Storage, Realtime or Edge Functions, so those services are left out.
- **Migrations**: a one-shot `migrate` service applies `supabase/migrations/` and then `supabase/seed.sql`. The app and the tests wait until it has finished.
- **App**: runs `next dev` on :3000, with the source bind-mounted and `node_modules` in a named volume so hot reload works.
- **Networking**: the `app` and `test` containers use `network_mode: service:kong`. That way `http://127.0.0.1:54321` reaches Kong from the server, from the browser on the host and from Playwright's browser inside `test`, and the `@supabase/ssr` cookie name is the same everywhere. Don't add a separate URL for server-side calls. Ports for the app and the tests therefore have to be published on the `kong` service.
- **Keys and env**: commit an `.env.compose` holding the public Supabase self-hosting demo keys and the same variable names as `.env.example`. Keep the same ports as the CLI so the defaults in `.env.example` and the tests still apply.
- **Test service**: based on the Playwright image and runs the whole suite. The e2e `webServer` keeps starting its own dev server on :3100 inside the container, so reset emails link to `localhost:3100`.
- **Drift check**: add a Vitest unit test, so it runs in the pre-commit hook, that compares the Auth settings in `supabase/config.jsonc` with the GoTrue environment variables in the compose file. Compare: sign-ups disabled, site URL, additional redirect URLs, minimum password length, rate limits, and the recovery email subject and template. Add a YAML parser as a dev dependency.
- **`supabase start` is no longer used for local work.** The CLI stays only for `migration new` and for production (`link`, `db push`).

## Docs

- New `README.md`: kept short. It has the one-line summary from `GLOSSARY.md`, a quick start (`docker compose up`, `docker compose run test`) and a link to `docs/setup.md`. Don't copy content from `docs/setup.md` into it.
- `docs/setup.md`: rewrite "Local development" and "Checks" around compose. Leave "Production" unchanged. Mention that compose and `supabase start` can't run at the same time because they use the same ports.

## Done when

- [x] ~~From a fresh clone with only Docker installed~~ With the Supabase CLI running (`pnpm supabase start`), `docker compose up app` serves the app, and `ana@financas.test` / `senha-de-teste` can sign in and open Categorias. (`app` was checked serving `/entrar`; sign-in and Categorias are exercised by the e2e suite in the `test` container, same image and env.)
- [x] `docker compose run test` passes the whole suite, including the password-recovery e2e test through Mailpit.
- [ ] ~~Changing an Auth setting in only one of `config.jsonc` and the compose file makes `pnpm test:unit` fail.~~ Dropped: Auth settings now live only in `config.jsonc`, so there is nothing to drift.
- [x] `README.md` and `docs/setup.md` are updated as described above (the port note became: compose and host `pnpm dev`/`pnpm test:e2e` share :3000/:3100).

## Out of scope

- CI: see `.scratch/ci/issues/01-run-compose-tests-in-ci.md`.

## Comments

**2026-12-08, scope changed during implementation.** Supabase stays on the CLI. Compose runs only `app` and `test`, with `network_mode: host`. Looking at what `supabase start` generates (the database setup SQL, the Kong rules that translate keys, ~80 GoTrue env vars, signing keys, the lifted email rate limit) showed that a compose copy would cost much more to maintain than the one command it saves. That makes the drift check unnecessary. See the rewritten `docs/adr/0003-local-stack-in-docker-compose.md`.

Built: `Dockerfile` (Node 24, pnpm, Chromium), `compose.yaml`, `.env.compose`, `pnpm test:all`, `README.md`, `docs/setup.md`. `pnpm typecheck` now runs `next typegen` first, because in a fresh checkout `LayoutProps` is undefined until a dev server or build has generated it.

Verified: `docker compose run --rm test` passes lint, typecheck, 35 integration tests and 48 e2e tests (password recovery through Mailpit included). `docker compose up app` serves `/entrar` and redirects `/` to sign-in.

**2026-12-08, review.** Two-axis review run against f404192. Fixed: setup.md said `test:all` runs every check, but it skips `pnpm build`; added the :3000/:3100 port clash with host processes and the rule to rebuild the image after a Playwright upgrade; README now states the host-networking requirement; corrected a compose comment. Checked and dismissed: a suspected pnpm store mismatch between root and `node` (the store is inside the `node_modules` volume, `/app/node_modules/.pnpm-store`). Left as is: the pnpm version is pinned in both the Dockerfile and `packageManager`, and the list of checks is repeated in `test:all`, the pre-commit hook and setup.md.
