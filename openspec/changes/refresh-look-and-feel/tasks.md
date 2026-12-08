# Tasks

## 1. Tokens, font and interface standards

- [x] 1.1 Keep the font fix in `src/app/globals.css` (`--font-sans: var(--font-geist-sans)`), make `--primary`, `--ring` and `--sidebar-primary` indigo in both themes, and add `--income`, the Category palette tokens (about ten, light and dark) and the two Partner avatar tokens, exposed as Tailwind colours. Verify with `pnpm typecheck` and `pnpm lint`
- [x] 1.2 Add an "Interface" section to `CODING_STANDARDS.md` with the rules in design.md (one primary action, use the desktop width, actions next to their item, "⋯" for rarer actions, explanations behind ⓘ or in empty states, whose Transaction it is, amount colours, one accent, Categories as chips). Verify it reads as review rules, one heading per rule like the existing sections

## 2. Bank-style amount entry

- [x] 2.1 With `/tdd`, add `typeDigit` and `deleteDigit` to `src/lib/money` from the localization scenarios (`8`,`0`,`0`; deleting; non-digits ignored; the 13-digit cap). Verify with `pnpm test:unit src/lib/money/money.test.ts`
- [x] 2.2 Build `src/components/amount-input.tsx`: digit typing, deletion, paste through `parseBRL` (with its error), `inputMode="numeric"`, and a `negative` prop showing the red "−". Use it in `TransactionForm` and the Opening balance form, which still submit the amount as text. Verify with `pnpm typecheck` and by updating the existing e2e tests that type amounts (`45,90` → `4590`) through a shared helper in `tests/e2e/helpers.ts`, then running `pnpm test:e2e tests/e2e/quick-add.spec.ts`

## 3. Category colour and icon

- [ ] 3.1 Write a failing integration test in `tests/integration/categories-db.test.ts`: every colour and icon key in `src/lib/categories/appearance.ts` can be saved, an unknown key is rejected, and after migration the default Categories have their colours and icons while others have `slate` and `tag`. Watch it fail with `pnpm test:integration tests/integration/categories-db.test.ts`
- [ ] 3.2 Create `src/lib/categories/appearance.ts` (colour key → token, icon key → lucide component, defaults by name) and a migration adding `categories.color` and `categories.icon` with their check constraints and values for existing rows. Reset the database (`sg docker -c "pnpm exec supabase db reset"`) and verify 3.1 passes
- [ ] 3.3 Extend `src/lib/categories` (types, zod input, list, create, update) with colour and icon, and verify with `pnpm test:integration tests/integration/categories.test.ts` after adding cases for saving and changing them
- [ ] 3.4 Build `CategoryChip`, and add colour and icon pickers (the fixed sets only) to the Category dialog. Recompose the Categories page as a dense list using the desktop width, with Kind as a badge, edit on the row and archive or restore in a "⋯" menu. Verify with `pnpm test:e2e tests/e2e/categories.spec.ts`, updated for the new controls

## 4. Partner avatars and the Spender

- [ ] 4.1 Write failing integration tests in `tests/integration/transactions-db.test.ts`: an Income with a `spender_id` is rejected, an Expense accepts a Partner or null, the two Partners' `avatar_color` differ and are each set, and the backfill gives a Variable Expense its `created_by` and a Fixed or Card bill Expense null. Watch them fail
- [ ] 4.2 Add a migration for `partners.avatar_color` (assigned by `created_at`, unique, not null) and `transactions.spender_id` with its check and backfill. Set avatar colours in `supabase/seed.sql`. Reset the database and verify 4.1 passes
- [ ] 4.3 With `/tdd`, add `defaultSpender(category, recorderId)` and `matchesPartner(transaction, partnerId)` to `src/lib/transactions` from the transactions spec's Spender-default and "Quem" scenarios. Verify with `pnpm test:unit src/lib/transactions/display.test.ts`
- [ ] 4.4 Extend `src/lib/transactions` (types, zod input, create, update, `listPeriod` with Spender, Recorder and avatar colours, `listEarners` → Partners with avatar colours) and a `spenderOf` helper. Verify with `pnpm test:integration tests/integration/transactions.test.ts` after adding cases for saving a Spender and reading the Recorder
- [ ] 4.5 Build `PartnerAvatar` (initial in the Partner's colour; two overlapping for "Casal"). Add a Spender choice to `TransactionForm` that follows `defaultSpender` until the Partner picks one, and show "Lançado por …" on the edit page. Verify with `pnpm typecheck` and `pnpm test:e2e tests/e2e/quick-add.spec.ts`

## 5. Spending by Category and the timeline

- [ ] 5.1 Write a failing integration test for a `category_spending` view (sums per Period and Category, refunds counted negative, RLS like `period_totals`). Add the view in a migration, reset, and verify it passes with `pnpm test:integration tests/integration/transactions-db.test.ts`
- [ ] 5.2 With `/tdd`, add `rankSpending(rows, limit)` (largest first, zero or negative last with no bar, bar widths, folding into "Outras") and `groupByDay(transactions)` (newest first, day Expenses total with refunds subtracted and Incomes excluded) to `src/lib/transactions`. Verify with `pnpm test:unit src/lib/transactions/display.test.ts`
- [ ] 5.3 Build `SignedAmount` (the amount colour rules, refunds as "+" marked "Estorno") and `SpendingByCategory` (folded and expandable variants). Use `SignedAmount` in `PeriodTotals`. Verify with `pnpm typecheck`
- [ ] 5.4 Recompose the Transactions page: Period switcher and totals in one header row, spending by Category (top five, "ver todas" for the rest), inline filters with "Quem" replacing "Quem recebeu", and the timeline (day nodes with totals, avatars, Category chips). Use the desktop width, with a side panel for the summary from `lg`. Verify with `pnpm test:e2e tests/e2e/transactions.spec.ts`, updated for the "Quem" filter and the new structure

## 6. Desktop entry row, editing in place and suggestions

- [ ] 6.1 Write a failing integration test for a `description_suggestions` view (each distinct Expense description with its most recent Category, most recent first). Add it in a migration, reset, and verify it passes
- [ ] 6.2 With `/tdd`, add `suggestDescriptions(suggestions, typed, activeCategoryIds)` (folded matching, an archived last Category fills only the description) to `src/lib/transactions`. Verify with `pnpm test:unit src/lib/transactions/display.test.ts`
- [ ] 6.3 Add shadcn's Combobox and Popover to `src/components/ui`. Use the Combobox for the Category choice (chips, most used first) and the description suggestions in `TransactionForm`. Verify with `pnpm typecheck` and `pnpm test:e2e tests/e2e/quick-add.spec.ts`
- [ ] 6.4 Build `TransactionRow` with display and edit modes, each edit row its own form calling the existing Server Actions: Enter saves, Escape discards, errors on the cell, "−" for a refund, Period move in a "⋯" menu, and edit and delete on hover or focus from `md`. Phone rows stay links to `/transacoes/[id]`. Verify with `pnpm test:e2e tests/e2e/transactions.spec.ts`, updated so desktop edits in place and mobile uses the edit page
- [ ] 6.5 Add the entry row at the top of the timeline from `md`: date and kind kept after a save, focus back on the amount, and focus on load when the page has `?novo=1` (then removed from the URL). Verify with `pnpm test:e2e tests/e2e/transactions.spec.ts` by moving the existing desktop add flow there
- [ ] 6.6 Make the sidebar's "Adicionar" a link to `/transacoes?novo=1`, keep the bottom bar's link to `/adicionar`, and remove `AddTransactionButton`'s dialog. Verify with `pnpm test:e2e tests/e2e/shell.spec.ts`, updated for both navigations
- [ ] 6.7 Make quick-add keep the date and the Income or Expense choice after a save. Verify with `pnpm test:e2e tests/e2e/quick-add.spec.ts`, updated for the "Ready for the next one" scenario

## 7. Home

- [ ] 7.1 Build `InfoPopover` and move the Expected balance hint, the Opening balance line and its edit trigger into it. Remove the home page's "+ Adicionar" button. Verify with `pnpm test:e2e tests/e2e/home.spec.ts`, updated for both
- [ ] 7.2 Recompose home: the Expected balance and the Current Period summary (totals plus folded spending by Category) on the left, the Current Period's latest Transactions as a short timeline with a link to Transações on the right from `lg`, one column on phones. Verify with `pnpm test:e2e tests/e2e/home.spec.ts`

## 8. Integration

- [ ] 8.1 Apply the accent and the money colours across the remaining screens (sign-in, password recovery, Opening balance setup, the edit page), removing the remaining narrow width caps where they leave empty desktop space. Verify with `pnpm typecheck` and `pnpm lint`
- [ ] 8.2 Run the full suite once (`docker compose run --rm test`) and verify it passes in both Playwright projects

## Workflow follow-up

- `/code-review` against the commit this change branches from.
- The Partners check the screens visually on a phone and a desktop.
- Archive the change with `/openspec-archive-change`, then `/retro`.
