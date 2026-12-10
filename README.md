# Finanças

A shared personal-finance ledger for a couple who pool all income in one account, set money aside in Reserves, and split what's left as personal Allowances.

## Quick start

You need Docker, Node 24 and pnpm.

```bash
pnpm install
docker compose up -d postgres  # local Postgres 17
pnpm db:migrate && pnpm db:seed
docker compose up app          # the app at http://localhost:3000
docker compose run --rm test   # lint, typecheck and every test suite
```

`pnpm test:integration` needs nothing running: each test file gets its own in-memory Postgres (PGlite). The app and the e2e tests use the compose Postgres.

Sign in as `ana@financas.test` with password `senha-de-teste`.

Full setup, running without Docker, and production: [docs/setup.md](docs/setup.md). Domain language: [GLOSSARY.md](GLOSSARY.md).
