# Finanças

A shared personal-finance ledger for a couple who pool all income in one account, set money aside in Reserves, and split what's left as personal Allowances.

## Quick start

You need Docker, Node 24 and pnpm (for the Supabase CLI). Compose uses host networking, so it needs Linux, or Docker Desktop with host networking turned on.

```bash
pnpm install
pnpm supabase start            # local Supabase (Postgres, Auth, Mailpit)
docker compose up app          # the app at http://localhost:3000
docker compose run --rm test   # lint, typecheck and every test suite
```

Sign in as `ana@financas.test` with password `senha-de-teste`.

Full setup, running without Docker, and production: [docs/setup.md](docs/setup.md). Domain language: [GLOSSARY.md](GLOSSARY.md).
