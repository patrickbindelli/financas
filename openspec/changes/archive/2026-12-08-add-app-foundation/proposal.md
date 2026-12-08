# Proposal

## Why

The repo has no code yet. Every later change (Transactions, the Plan, Reserves, Closing, charts) needs the same base: a running app, a way for exactly the two Partners to sign in, money shown the Brazilian way, and the Categories that every Expense belongs to. Building that base first, and on its own, keeps those later changes small.

## What Changes

- Scaffold the web app on the stack chosen in ADR-0001 (Next.js, shadcn/ui, Supabase Postgres and Auth, deployed to Vercel), with a local Supabase stack for development and tests.
- Sign-in with email and password for exactly two Partners. Public sign-up is disabled, and every page and every row of data requires a signed-in Partner.
- The whole interface in pt-BR, with every amount shown as BRL (`R$ 1.234,56`) and dates as `dd/mm/aaaa`.
- Categories that each have a Kind (Fixed or Variable), seeded with a default set that includes a Variable "Cartão de crédito" Category for Card bills. Partners can add, rename, re-kind and archive Categories.
- An app shell that works on desktop and mobile, with navigation and a sign-out action. Screens for later changes are not part of this change.

## Capabilities

### New Capabilities

- `partner-access`: who can sign in (exactly the two Partners), how sessions work, and the guarantee that no data is reachable without a signed-in Partner.
- `localization`: pt-BR interface language and the display and entry format for BRL amounts and dates.
- `categories`: Categories, their Kind, the default set, and how Partners manage them.

### Modified Capabilities

None. There are no existing specs.

## Impact

- New Next.js application at the repo root (package.json, app source, configuration).
- New `supabase/` directory with migrations and seed data. It requires Docker for local development.
- Dependencies: Next.js, React, Tailwind CSS, shadcn/ui, the Supabase client libraries, the Supabase CLI, and test tooling.
- External setup only a person can do: create the production Supabase project and the Vercel project, and create the two Partner accounts.
- Follows ADR-0001. Doesn't conflict with ADR-0002, because the "Cartão de crédito" Category is where Card bills will be recorded.
