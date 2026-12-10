# Self-hosted Postgres on Coolify, with auth in the app

Supersedes ADR 0001's choice of Supabase and Vercel, and all of ADR 0003.

We want to hold our own data rather than depend on a hosted service, and keep the setup small enough for two people to maintain. The app and a plain Postgres 17 now run on our own Oracle server under Coolify, which provides HTTPS through its proxy and scheduled backups to Oracle Object Storage. Auth lives inside the app with Better Auth, whose tables sit in the same database. The app queries through Drizzle, and migrations run when the container starts. Database rules (guards, balance checks, defaults) stay in Postgres as PL/pgSQL, kept in hand-written Drizzle custom migrations beside the generated table migrations.

## Considered options

- **Self-host the Supabase stack.** Rejected: around eight services (Kong, GoTrue, PostgREST and others) to run and upgrade for two users. ADR 0003 already found this stack too heavy even for local use.
- **Keep Row Level Security.** Rejected: RLS guarded a database that Supabase exposed to the internet through PostgREST. Now only the app can reach Postgres, on Coolify's internal network, and both Partners have equal rights to everything. So the app checks for a signed-in Partner at one gate, and triggers read the acting Partner from a per-transaction setting.
- **Password recovery by email.** Rejected: an SMTP pipeline for two people who run the server. A server-side script sets a password and ends that Partner's sessions. A similar script creates the accounts.
- **Kysely with raw SQL migrations.** Not chosen: Drizzle's TypeScript schema was preferred as easier to maintain by hand.
- **SQLite for local tests.** Rejected: it can't run the PL/pgSQL rules the integration tests exist to check, and Drizzle schemas can't be shared across databases. Integration tests run on PGlite (Postgres in WASM, in-process). Dev and e2e run on Postgres in Docker Compose.

## Consequences

- Every account is a Partner. There are no other accounts.
- Backups and restore tests are now our job, through Coolify's scheduled `pg_dump`.
- The database must never be published outside Coolify's network: the app is now the only guard on access.
