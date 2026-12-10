---
status: superseded by ADR-0005
---

# The app and tests run in Docker Compose; Supabase stays on the CLI

Locally, the Supabase CLI (`pnpm supabase start`) runs Supabase, and `compose.yaml` runs only the app (`next dev`) and a test runner. Both compose services use the host network. That way `http://127.0.0.1:54321` reaches the CLI's stack from the server, the host's browser and Playwright's browser alike, and the auth cookie, which `@supabase/ssr` names after the Supabase URL's host, keeps one name everywhere. The compose environment (`.env.compose`) holds the CLI's fixed local keys, so nobody copies values from `supabase status` by hand.

## Considered options

- **Put Supabase in compose too, from Supabase's self-hosting stack.** Rejected after looking at what `supabase start` generates. There's a ~250-line SQL script that runs when the database starts, and a Kong config that translates `sb_publishable_…`/`sb_secret_…` keys into JWTs with Lua expressions and serves the email templates to GoTrue. GoTrue needs about 80 env vars, some of which the CLI changes from `config.jsonc` (it lifts the email rate limit locally). On top of that come signing keys for both GoTrue and PostgREST. We would have to copy all of it and keep it in step with every CLI upgrade and with `config.jsonc`, only to save one command.
- **Run the Supabase CLI inside compose with the Docker socket mounted.** Not chosen for now: it needs the project mounted at the same absolute path inside the container, and `docker compose down` would not stop the CLI's containers.
- **A separate internal Supabase URL for server-side calls (bridge networking).** Rejected: the cookie name would differ between server and browser unless the Supabase client code set it explicitly, which would mean changing app code just to run it in Docker.

## Consequences

- `network_mode: host` needs Linux, or Docker Desktop with host networking turned on.
- `supabase/config.jsonc` remains the only place the local Auth settings live, so nothing can drift.
- If a Supabase CLI release changes its default local keys, `.env.compose` has to be updated to match `supabase status`.
