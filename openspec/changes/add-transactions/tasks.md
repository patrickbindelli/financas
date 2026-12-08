# Tasks

## 1. Periods in TypeScript

- [ ] 1.1 In `src/lib/dates/dates.test.ts`, write failing tests for `periodOf` (31/01/2027 → 2027-02, 30/01/2027 → 2027-01, 27/02 and 28/02/2027, 31/12/2026 → 2027-01), `shiftPeriod` (±1, across years), `formatPeriod` ("Fevereiro 2027") and `currentPeriod(now)` (31/01/2027 in São Paulo → Fevereiro 2027). Watch them fail with `pnpm test:unit`
- [ ] 1.2 Implement them in `src/lib/dates/dates.ts`, with a Period represented as its first day (`aaaa-mm-01`). Verify that 1.1 passes

## 2. Opening balance and Transactions in the database

- [ ] 2.1 Write `tests/integration/transactions-db.test.ts`. As a Partner, through the Supabase client, it covers:
  - `period_of` gives the same Period as `periodOf` for the 1.1 date table, called via `rpc`,
  - inserts are rejected when there's no Opening balance, the date is in the future or before the Opening balance, an Income has a Category or no Earner or isn't positive, an Expense has no Category or a zero amount, or the Category is archived,
  - the Period is filled in from the date, can be moved ±1 but not ±2, and follows a changed date unless it is set explicitly,
  - an existing Expense keeps its archived Category when only the amount changes,
  - a second Opening balance row is rejected, and an Opening balance date later than the earliest Transaction is rejected,
  - an anonymous client and an authenticated non-Partner can't read or write either table.

  Watch it fail with `pnpm test:integration`
- [ ] 2.2 Add a migration with `opening_balance`, the `transaction_kind` enum, `transactions` with its check constraints and index on `period`, `public.period_of`, the guard triggers on both tables (design.md), RLS policies following the categories pattern (Transactions can also be deleted, the Opening balance can't), and the `period_totals` and `expected_balance` views as `security_invoker`. Run `pnpm exec supabase db reset` (see the local Supabase memory: through `sg docker`) and verify that 2.1 passes
- [ ] 2.3 Extend 2.1 with the totals: the spec's Leftover-with-refund and Shortfall scenarios against `period_totals`, and the Expected balance scenarios, including a Transaction moved to the next Period, against `expected_balance`. Verify they pass
- [ ] 2.4 Regenerate or extend the database types if the project keeps them, and verify with `pnpm typecheck`

## 3. Domain modules

- [ ] 3.1 Write failing tests in `tests/integration/transactions.test.ts` for `src/lib/transactions`: `createTransaction`, `updateTransaction`, `deleteTransaction`, `listPeriod`, `getTotals` and `categoriesByUse` (most-used first). Each database exception should become its pt-BR message, and zod should reject invalid input before any database call. Add `src/lib/opening-balance` tests for `getOpeningBalance` and `setOpeningBalance`, plus `getExpectedBalance`. Watch them fail
- [ ] 3.2 Implement both modules, following `src/lib/categories/categories.ts` (client passed in, `{ ok, error }` results, messages added to `src/lib/messages.ts`). Verify that 3.1 passes
- [ ] 3.3 Add a unit-tested `describeTransaction` (falls back to the Category name or "Receita de <Earner>") and `matchesSearch` (ignores case and accents) in `src/lib/transactions`. Verify with `pnpm test:unit`

## 4. Opening balance and home page

- [ ] 4.1 Write `tests/e2e/home.spec.ts`. With no Opening balance, the home page asks for one, and so does `/adicionar`. After setting R$ 1.000,00 (and, in another case, a negative amount with "Saldo negativo"), the home page shows "Saldo esperado" with that amount, the Current Period's Income, Expenses and Leftover, and "+ Adicionar". Watch it fail with `pnpm test:e2e home`. Extend the e2e helpers to reset Transactions and the Opening balance between tests
- [ ] 4.2 Build the Opening balance form (amount, "Saldo negativo", date) with its Server Action, and rebuild `src/app/(app)/page.tsx` as the summary. Verify that 4.1 passes

## 5. Quick-add

- [ ] 5.1 Write `tests/e2e/quick-add.spec.ts` covering:
  - the amount is focused,
  - typing `45,90`, picking "Mercado" and saving creates an Expense (visible on the home totals),
  - the Income switch presets the Earner to the signed-in Partner,
  - "Estorno" saves a negative Expense,
  - a future date and an empty Category show pt-BR errors,
  - the form clears after saving, and "Desfazer" removes the Transaction,
  - the Period selector offers only the date's Period and the two next to it,
  - on the desktop project, "+ Adicionar" on the home page opens the form in a dialog.

  Watch it fail
- [ ] 5.2 Build `TransactionForm`, its Server Actions, the `/adicionar` page and the desktop dialog trigger (design.md). Verify that 5.1 passes on both Playwright projects
- [ ] 5.3 Add an e2e case for a failed save while offline (`context.setOffline(true)`): the "sem conexão" message shows and the typed values stay. Make it pass

## 6. Transactions page and editing

- [ ] 6.1 Write `tests/e2e/transactions.spec.ts` covering:
  - opening `/transacoes` shows the Current Period with its totals and Transactions newest first, grouped by date,
  - the arrows stop at the Opening balance's Period and at the Period after the current one,
  - a salary dated on the last day of a month and moved to the next Period is listed there,
  - the Category, Earner and search filters narrow the list without changing the totals,
  - an archived Category shows "(arquivada)",
  - tapping a Transaction opens it for editing, and editing the other Partner's Transaction works,
  - deleting asks for confirmation, and cancelling keeps the Transaction.

  Watch it fail
- [ ] 6.2 Build `/transacoes` (Period from `?periodo=`, filters in the URL) and `/transacoes/[id]` (the form plus "Excluir"). Verify that 6.1 passes
- [ ] 6.3 Add "Transações" to `MainNav`, and a "+ Adicionar" action reachable from every signed-in page. Extend `shell.spec.ts` to check both on the desktop and mobile projects, and verify it passes

## 7. Installable app

- [ ] 7.1 Write an e2e test checking that `/manifest.webmanifest` has `name` "Finanças", `display` "standalone" and `start_url` "/adicionar", and icons of 192 and 512 px that load. Also check that a signed-out visit to `/adicionar` ends on quick-add after signing in. Watch it fail
- [ ] 7.2 Add `src/app/manifest.ts`, the icons in `public/` and the iOS metadata in `src/app/layout.tsx`. Verify that 7.1 passes and that Chrome DevTools' Application → Manifest panel reports the app installable with no errors

## 8. Final checks

- [ ] 8.1 Run `docker compose run --rm test` and verify that lint, typecheck, unit, integration and e2e all pass
- [ ] 8.2 On a phone (or a phone viewport plus DevTools' installability check), install the app, launch it, record an Expense and a refund, and check the home and Transactions pages in light and dark mode. Record any layout issue as a `.scratch/` note
- [ ] 8.3 Update `docs/setup.md`: the Opening balance is the first step after deploying, and how to install the app on Android and iOS. Verify the steps read correctly against the running app

## Workflow follow-up

- Run `/code-review` against this change's branch point, using `proposal.md` and the four spec deltas as the Spec axis.
- Archive with `/openspec-archive-change`. This creates `openspec/specs/transactions`, `periods`, `shared-account` and `installable-app`.
- Run `/retro` before clearing context.
