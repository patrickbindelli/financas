# Design

## Context

This is a greenfield repo. The stack is fixed by ADR-0001: TypeScript, Next.js, shadcn/ui and Supabase (Postgres and Auth) on Vercel, all on free tiers. The machine has Node 24 and pnpm; Docker will be installed so that the Supabase CLI can run a local stack. There is exactly one household, with two Partners. See proposal.md for the motivation and the specs for the required behavior.

## Goals / Non-Goals

**Goals:**
- A codebase that later changes (Transactions, Plan, Reserves, Closing, charts) can extend without reworking this foundation.
- Access rules enforced in the database, so a bug in the interface cannot expose or change data.
- One well-tested module for BRL amounts and one for Brazilian dates, which every later screen reuses.

**Non-Goals:**
- Installable PWA and the quick-add screen. Both come with the Transactions change.
- Multiple households, roles, or anyone besides the two Partners.
- Translations other than pt-BR.
- CI pipeline. The repo has no remote yet. Tests run locally until there is one.

## Decisions

### Next.js App Router with Server Components and Server Actions
Pages render on the server and read data with the signed-in Partner's session. Changes go through Server Actions that validate input with zod before touching the database. This gives a single place to validate each change and avoids a separate API layer.
*Alternative:* a client-side SPA talking to Supabase directly. It was rejected because validation would be split between browser and database, and every page would show a loading state.

### Sessions with `@supabase/ssr` and middleware
The session lives in cookies managed by `@supabase/ssr`. Next.js middleware refreshes it and sends signed-out visitors to `/entrar?next=<path>`. Supabase's refresh tokens keep a Partner signed in on their phone indefinitely, which meets "Sessions persist on the device".

### Partners table plus Row Level Security
A `partners` table links each of the two Supabase Auth users to a display name. Every financial table has RLS enabled, with policies that allow access only when `auth.uid()` is in `partners`. Sign-up is disabled in Supabase Auth (`enable_signup = false` locally and in the production project settings). The `partners` check still protects the data if that setting is ever switched back on by mistake. The `partners` table will also serve as the source of Earners later.
*Alternative:* allow any authenticated user. It was rejected because one wrong dashboard setting would then open the data to anyone.

### No household table
With exactly one household, a `household_id` on every row would add joins and policy complexity for nothing. If a second household were ever needed, that would be a new decision and a migration.

### Money as integer centavos
Amounts are stored as `bigint` centavos and handled in TypeScript through a small `money` module. It parses Brazilian input into centavos, formats centavos as `R$ 1.234,56` (built on `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`) and does arithmetic on integers only. Floats never hold money.
*Alternative:* Postgres `numeric` with decimal strings in TypeScript. It was rejected because one integer type is simpler end to end and no fractional centavos are needed.

### Dates as calendar dates in São Paulo time
Dates that will belong to Transactions are stored as Postgres `date`, with no time and no time zone. A `dates` module provides `today()` computed in `America/Sao_Paulo` and parses and formats `dd/mm/aaaa`. This change only needs the module; Periods will be built on it later.

### Categories schema
`categories(id uuid, name text, kind category_kind ('fixed'|'variable'), is_card_bill boolean default false, archived_at timestamptz null, created_at, updated_at)`. The database enforces the rules:
- A unique index on `lower(btrim(name)) WHERE archived_at IS NULL`: active names are unique.
- A unique partial index on `is_card_bill WHERE is_card_bill`: there is at most one Card bill Category.
- A trigger rejects archiving the Card bill Category or changing its `kind` from `variable`.
- No DELETE policy: Categories cannot be deleted through the API.

The default Categories are inserted by a migration rather than `seed.sql`, so production gets them too. `seed.sql` only creates the two local test Partners.

### pt-BR strings written directly, no i18n library
The app has one language, so the interface text is written in pt-BR in the components. Shared messages, such as validation errors and the sign-in error, live in one `messages` module so their wording stays consistent.
*Alternative:* next-intl. It was rejected as unnecessary indirection for a single language. Adding it later only means moving the strings.

### UI shell
shadcn/ui components on Tailwind. A responsive layout has a sidebar on desktop and a bottom navigation bar on mobile, with a sign-out action. Only the Categories page has content in this change; the home page is a placeholder.

### Testing
- **Vitest unit tests** for the `money` and `dates` modules (every localization scenario).
- **Vitest integration tests** against the local Supabase stack for access rules and Category constraints. They sign in as a test Partner, as an authenticated non-Partner and anonymously, and call the database directly, so RLS and triggers are tested where they're enforced.
- **Playwright end-to-end tests** for sign-in, redirect, sign-out and the Category management flows, against `next dev` and the local Supabase stack.

## Risks / Trade-offs

- [Supabase free projects pause after about 7 days without activity] → Daily use keeps it awake. If it pauses during a holiday, restoring it from the dashboard takes a minute and no data is lost.
- [Docker is a new local dependency] → It's only needed for development and tests. Its installation is the first task, and it's checked before anything else depends on it.
- [`Intl` output contains a non-breaking space (`R$ 1.234,56`)] → The tests compare with the exact `Intl` output, normalizing spaces only in assertions, so the display stays correct for screen readers.
- [Accounts are created by hand] → The setup steps are documented in `docs/setup.md` and can become a `/wizard` script. There are only two accounts, created once.

## Migration Plan

This is greenfield, so there is no data to migrate. To deploy:
1. Create the production Supabase project, disable sign-up in its Auth settings, and link it with `supabase link`.
2. Run `supabase db push` to apply the migrations, including the default Categories.
3. Create the two Partner users in Supabase Auth, then insert their `partners` rows.
4. Create the Vercel project, set the Supabase URL and anon key as environment variables, and deploy.

Rollback means redeploying the previous Vercel build. Database migrations in this change only create tables, so rolling them back isn't needed before any real data exists.

## Open Questions

- Exact wording and order of the default Category names. Partners can rename them in the app, so this changes nothing in the plan.
