# Tasks

Test seams (design.md › Test seams) are driven with `/tdd`. Nothing else gets new tests. Start Supabase with `sg docker -c "pnpm exec supabase start"`, and apply migrations with `sg docker -c "pnpm exec supabase db reset"`.

## 1. The Plan in the database

- [x] 1.1 With `/tdd`, write `tests/integration/plan-db.test.ts` one slice at a time. Add each part of the first migration (design.md › One `planned_items` table with a `kind`, `planned_items_guard`) as its test goes red:
  - each kind's shape (an income needs a name and an Earner, a bill a name and a Category, a contribution a Reserve), a zero or negative amount refused, and a second contribution to the same Reserve in a Period refused,
  - no item without an Opening balance,
  - the editable window: inserting, updating and deleting in the Current and next Period pass, and in an earlier Period they're refused,
  - the date rule (one Period either side passes, two is refused) and the fixed fields (`period`, `kind`, `copied_from`),
  - an archived Category or Reserve refused on insert and on change, and kept on an unrelated edit,
  - `copied_from` must be in the previous Period and can only be used once, and it's free again after the copy is deleted,
  - an anonymous client and an authenticated non-Partner can't read or write `planned_items`.

  Verify with `pnpm test:integration tests/integration/plan-db.test.ts`
- [x] 1.2 With `/tdd`, extend `plan-db.test.ts` with the link rules, adding the second migration (design.md › The link is `transactions.planned_item_id`) as each test goes red:
  - recording a Transaction already linked,
  - a link refused for the wrong kind, Period or Reserve, for a refund, and for a second Transaction or a second item,
  - a new link refused in a past Plan,
  - the link ending (and the write saved) when the Transaction is deleted, moved to another Period, changes kind, becomes a refund or changes Reserve,
  - deleting an item keeping its Transaction,
  - an item's Reserve change refused while it's linked to a Contribution.

  Verify with `pnpm test:integration tests/integration/plan-db.test.ts`

## 2. Domain logic

- [x] 2.1 With `/tdd`, extend `src/lib/dates/dates.test.ts` with `nextPeriodDate`: every scenario in the spec's "Copied dates move one Period", plus the year boundary (31/12/2026 → 31/01/2027, and 15/12/2026 → 15/01/2027), then implement it. Verify with `pnpm test:unit src/lib/dates`
- [x] 2.2 With `/tdd`, write `src/lib/plan/plan.test.ts` for `projectedLeftover` (the three "Projected leftover" scenarios), `planSummary` (the "Last month" scenario) and `itemState` (late bill, late income, a fulfilled item and a Planned contribution never late, and an item due today not late), then implement them. Verify with `pnpm test:unit src/lib/plan`
- [x] 2.3 Implement the rest of `src/lib/plan` (design.md › `src/lib/plan`, Copying). Add pt-BR messages in `src/lib/messages.ts` for `plan_period_closed`, `plan_item_fixed`, `plan_date_too_far`, `plan_link_mismatch`, `plan_copy_source`, a taken link and a duplicate Planned contribution, and give every zod check its own message. Write `tests/integration/plan.test.ts` with one test each for create, link and copy covering their error mapping. Verify with `pnpm test:integration tests/integration/plan.test.ts`
- [x] 2.4 Extend `src/lib/transactions`: `TransactionInput.plannedItemId` written by `createTransaction`, and the new exceptions mapped. Verify with `pnpm typecheck` and `pnpm test:integration tests/integration/transactions.test.ts`

## 3. Navigation

- [x] 3.1 Add shadcn's `Sheet` component, and give `MainNav` the "Plano" link and the phone's "Mais" sheet with Reservas and Categorias, marking "Mais" as current on those pages (design.md › Interface). Update existing e2e tests that click "Reservas" or "Categorias" in the bottom bar, if any. Verify with `pnpm typecheck`, the affected e2e files by path, and a hand check at phone and desktop widths

## 4. The Plano page

- [x] 4.1 Build `/plano`: the Period browser, the Opening balance setup when there's none, the three sections sorted by date with the state badges, planned and real amounts, the Projected leftover for the Current and next Period, the empty state, and the past-Period summary with no actions. Verify with `pnpm typecheck`, then check by hand against the spec's "The Plan page", "Late items are marked" and "A past Period's Plan" scenarios
- [x] 4.2 Add the item dialog (Novo item / Editar) for the three kinds, and Excluir. Verify with `pnpm typecheck`, then check by hand against the item-shape and editable-window scenarios
- [x] 4.3 Add "Registrar": the `plano` preset in `presetFrom`, prefilling `TransactionForm` on `/adicionar` and `/transacoes?novo=1`, and saving with `plannedItemId`. Verify with `pnpm typecheck`, then check by hand against "Paying the Card bill" and the archived-Category scenario, on a phone and a desktop width
- [x] 4.4 Add "Vincular" (the candidate list) and "Desvincular". Verify with `pnpm typecheck`, then check by hand against the "Linking a recorded Transaction" scenarios
- [x] 4.5 Add the copy dialog: preselection, "já copiado", the unavailable Reserve, and archived rows with a replacement or "Descartar" blocking confirmation until each is resolved. Verify with `pnpm typecheck`, then check by hand against every copying scenario

## 5. Início

- [x] 5.1 Show "Sobra prevista" with a link to `/plano` in the Current Period card when it has a Plan. Update `tests/e2e` home tests if the card's content they assert on changed. Verify with `pnpm typecheck`, then check by hand against the "With a Plan" and "Without a Plan" scenarios

## 6. Wrap-up

- [x] 6.1 Run the full suite once (`docker compose run --rm test`, or `pnpm test:all`) and fix anything red

## 7. Plano refinements

Decided after the first build (design.md › Plano refinements). No new tests: these are UI changes and a wrapper over `createTransaction`.

- [x] 7.1 Add `formatDayMonth` to `src/lib/dates`, `projectedParts` to `src/lib/plan`, the `late`, `pending` and `done` colour tokens to `globals.css`, and record the status-colour exception in `CODING_STANDARDS.md`. Verify with `pnpm typecheck`
- [x] 7.2 Rework `/plano`'s layout: bills in the wide column, group totals with what's pending, the summary as a sum ending in "Sobra prevista", sentence-case coloured badges, `dd/mm` dates, and both header buttons `outline`. Verify with `pnpm typecheck`, then check by hand against "Group totals", "How the Projected leftover is reached" and "Late items are marked"
- [x] 7.3 Add `recordPlannedItem` to `src/lib/plan` and the row's quick "Pagar"/"Receber"/"Guardar" popover, "Registrar" on a row whose Category or Reserve is archived, and the actual amount linking to its Transaction. Verify with `pnpm typecheck`, then check by hand against "Quick recording on the row"
- [x] 7.4 Sentence case and `dd/mm` in the copy dialog ("Já copiado"). Note the cash-window idea in `.scratch/cash-windows/`. Verify with `pnpm typecheck`
- [x] 7.5 Run the full suite once and fix anything red

## 8. Adding in place

- [x] 8.1 Turn `ItemForm` into a form with a dialog and an inline layout, add the add card under the Period stepper (folded on phones), and keep the dialog for "Editar" only. Verify with `pnpm typecheck`, then check by hand against "Adding items in place" at phone and desktop widths
- [x] 8.2 Run the full suite once and fix anything red

## Workflow follow-up

- `/code-review` against the branch point of `add-plan` (it's stacked on `retro-after-reserves`).
- Archive with `/openspec-archive-change`, then `/retro`.
