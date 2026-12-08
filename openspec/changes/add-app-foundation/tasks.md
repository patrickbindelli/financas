# Tasks

## 1. Tooling and scaffold

- [x] 1.1 Install Docker (a step only you can do, on your machine). Verify that `docker run --rm hello-world` succeeds without sudo
- [x] 1.2 Scaffold a Next.js App Router app with TypeScript (strict), Tailwind and ESLint at the repo root using pnpm. Verify that `pnpm build` and `pnpm lint` pass
- [x] 1.3 Initialise shadcn/ui and add the base components needed (button, input, label, form, card, table, dialog, select, dropdown-menu, sonner). Verify that `pnpm build` passes
- [x] 1.4 Add Vitest with separate `unit` and `integration` projects, plus Playwright. Verify that `pnpm test:unit`, `pnpm test:integration` and `pnpm test:e2e` each run (with zero tests) and exit successfully
- [x] 1.5 Add the Supabase CLI as a dev dependency and run `supabase init`. Set `enable_signup = false` in `supabase/config.toml`. Verify that `pnpm supabase start` brings up the local stack and `pnpm supabase status` prints its URLs
- [x] 1.6 Add `@supabase/supabase-js`, `@supabase/ssr` and zod, plus `.env.example` with the Supabase URL and anon key variables. Verify that the app reads them from `.env.local` and `pnpm build` passes

## 2. Localization modules

- [x] 2.1 Build the `money` module test-first: integer-centavo arithmetic, parsing of Brazilian input and BRL formatting. Verify that unit tests cover every scenario in `specs/localization` (summing centavos, large and negative amounts, `1.234,56`, `1.234`, `12.5`, rejecting `10,555`)
- [x] 2.2 Build the `dates` module test-first: `today()` in America/Sao_Paulo, plus `dd/mm/aaaa` parsing and formatting. Verify that unit tests cover the display scenario and the late-evening scenario, with a fixed clock
- [x] 2.3 Create the shared pt-BR `messages` module (validation errors and the sign-in error) and set `<html lang="pt-BR">`. Verify that the rendered page has `lang="pt-BR"`. Each message is verified by the tests of the flow that shows it (no tautological constants test)

## 3. Partners and access rules in the database

- [ ] 3.1 Write the migration for the `partners` table (user id → display name), enable RLS on it, and create an `is_partner()` helper that checks `auth.uid()`. Verify that `pnpm supabase db reset` applies it cleanly
- [ ] 3.2 Make `supabase/seed.sql` create two local test Partners (auth users plus `partners` rows) and one authenticated non-Partner user for tests. Verify that both Partners can sign in through the local Auth API
- [ ] 3.3 Write integration tests for access at the source: an anonymous request and a non-Partner session read nothing and change nothing, and a Partner session can read `partners`. Verify that `pnpm test:integration` passes
- [ ] 3.4 Write an integration test showing that a direct sign-up call to the local Auth API is rejected. Verify that `pnpm test:integration` passes

## 4. Sign-in, sessions and recovery

- [ ] 4.1 Add Supabase server and browser clients via `@supabase/ssr`, plus middleware that refreshes the session and redirects signed-out visitors to `/entrar?next=<path>`. Verify with an e2e test: a signed-out visit to `/categorias` lands on `/entrar`, and after signing in it returns to `/categorias`
- [ ] 4.2 Build the `/entrar` sign-in page, with no sign-up link. Show the generic "E-mail ou senha incorretos" error for a wrong email and for a wrong password. Verify with e2e tests for correct credentials, an unknown email and a wrong password
- [ ] 4.3 Add sign-out ("Sair"). Verify with an e2e test that signing out lands on `/entrar` and protected pages redirect again
- [ ] 4.4 Add password recovery (`/recuperar-senha` request form and `/redefinir-senha` set-password page) with a neutral confirmation message. Verify with an e2e test that uses the local Supabase mail catcher (Inbucket/Mailpit) to follow the link and sign in with the new password
- [ ] 4.5 Verify session persistence with an e2e test: reuse the saved storage state in a new browser context and land in the app without signing in

## 5. App shell

- [ ] 5.1 Build the responsive layout: a sidebar on desktop and a bottom navigation bar on mobile, with links to "Início" (placeholder) and "Categorias" and the "Sair" action. Verify with Playwright at a desktop size and a mobile size that the navigation is visible and works

## 6. Categories

- [ ] 6.1 Write the `categories` migration: the `category_kind` enum, the table, the unique active-name index, the single-Card-bill index, the protection trigger, and RLS policies (select, insert and update for Partners, with no delete). Verify that `pnpm supabase db reset` applies it cleanly
- [ ] 6.2 Insert the fifteen default Categories in a migration, with "Cartão de crédito" marked as the Card bill Category. Verify with an integration test that a fresh database has exactly the listed names and Kinds
- [ ] 6.3 Write integration tests for the database rules: a duplicate active name (case and spaces ignored) is rejected, deletes are refused, and archiving or re-kinding the Card bill Category is rejected. Verify that `pnpm test:integration` passes
- [ ] 6.4 Write Server Actions for creating, renaming, changing Kind, archiving and restoring Categories, with zod validation and pt-BR errors (empty name, name in use, restoring into a name clash). Verify with integration tests that each action does what the `specs/categories` scenarios say
- [ ] 6.5 Build the `/categorias` page: an active list grouped by Kind, an archived list, create and edit dialogs, and archive and restore actions. The archive action and the Kind control are disabled for "Cartão de crédito". Verify with e2e tests for creating, renaming, changing Kind, archiving, restoring and the protected Category
- [ ] 6.6 Verify with an e2e test that both Partners see the same data: a Category change made as Partner A is visible to Partner B after a page reload

## 7. Setup documentation

- [ ] 7.1 Write `docs/setup.md` covering local development (Docker, `supabase start`, `.env.local`, test commands) and the production setup steps from design.md (Migration Plan). Verify by following the local steps from a clean clone and getting `pnpm dev` running with a working sign-in

## 8. Integration check

- [ ] 8.1 Run the whole suite (`pnpm lint`, `pnpm build`, `pnpm test:unit`, `pnpm test:integration`, `pnpm test:e2e`) against a freshly reset local database. Verify that everything passes

## Workflow follow-up

- Run `/code-review` against the branch point before archiving.
- Production deploy (Supabase project, Vercel project, creating the two Partner accounts) is done by a person following `docs/setup.md`. A `/wizard` script can automate it.
- Archive the change with `/openspec-archive-change` once it's reviewed and deployed.
