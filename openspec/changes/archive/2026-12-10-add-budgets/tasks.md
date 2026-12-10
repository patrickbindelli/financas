# Tasks

Only the test seams in design.md › Test seams are driven with `/tdd`, and nothing else gets new tests. Integration tests run on PGlite: `pnpm test:integration <file>`.

## 1. Budgets in the database

- [x] 1.1 With `/tdd`, write `tests/integration/budgets-db.test.ts` one slice at a time. Add the `budgets` table to `src/db/schema.ts` (then `pnpm db:generate`), and grow the custom migration with `budgets_guard` (design.md › A `budgets` table, `budgets_guard`) as each test goes red:
  - a Budget for a Variable Category passes; Fixed, the Card bill's and archived Categories are refused, both on insert and on a Category change; a zero amount is refused; a second Budget for the same Category in a Period is refused;
  - no Budget without an Opening balance;
  - the window: insert, update and delete pass in the Current and next Period and are refused in an earlier one;
  - `period` and `copied_from` are fixed, and `copied_from` must be in the previous Period and can be used only once;
  - an unrelated edit keeps a Category that was archived or became Fixed after the Budget was made.

  Verify with `pnpm test:integration tests/integration/budgets-db.test.ts`
- [x] 1.2 With `/tdd`, extend `budgets-db.test.ts` with the Category side, changing `categories_guard` in the same custom migration (design.md › `categories_guard` gains the Budget rule): with a Budget in the Current or next Period, changing the Category to Fixed and archiving it are refused; with only a past Budget, both pass; renaming and recolouring still pass. Verify with `pnpm test:integration tests/integration/budgets-db.test.ts`, then `pnpm test:integration tests/integration/categories-db.test.ts` still passes.

## 2. Domain logic

- [x] 2.1 With `/tdd`, extend `src/lib/plan/plan.test.ts`, then implement it (design.md › Pure functions):
  - `projectedParts` with Budgets: the spec's "Budget partly spent", "Budget overspent" and "How the Projected leftover is reached";
  - `difference` for each kind: "Power bill above/below the estimate", "Higher salary", "More set aside";
  - `budgetDifference`;
  - `planSummary`'s Difference and fulfilled totals: "Bills so far", "Last month", "Budgets last month".

  Verify with `pnpm test:unit src/lib/plan`
- [x] 2.2 With `/tdd`, write `tests/integration/budgets.test.ts` for `listBudgets`' `spent`, against the spec's "What a Budget has spent" scenarios (several purchases, a refund, an Expense fulfilling a Planned bill, an Expense moved to the next Period). Implement `listBudgets` in `src/lib/plan`. Verify with `pnpm test:integration tests/integration/budgets.test.ts`
- [x] 2.3 Implement `createBudget`, `updateBudget` and `deleteBudget`, mapping `budget_category_fixed`, `budget_category_card_bill` and `budgets_one_per_category` to new messages in `src/lib/messages.ts`, and reusing the plan messages for the shared exceptions. Add one test to `budgets.test.ts` covering the error mapping. Verify with `pnpm test:integration tests/integration/budgets.test.ts`
- [x] 2.4 Extend copying (design.md › Copying): `copyChoicesFrom` and `copyFromPrevious` take Budgets, with `category-planned` and the `not-variable` reason. Extend `tests/integration/plan.test.ts`'s copy test so it copies one Planned item and one Budget together. Verify with `pnpm test:integration tests/integration/plan.test.ts` and `pnpm test:unit src/lib/plan`
- [x] 2.5 Map `category_budgeted` in `src/lib/categories`' `failure()` before the generic 23514, with its own message. Verify with `pnpm typecheck` and `pnpm test:integration tests/integration/categories.test.ts`

## 3. The Plano page

- [x] 3.1 Add the "Orçamentos" section and `BudgetRow` (Category chip, progress bar, amount line, "Estourado", Editar and Excluir), placed per design.md › Interface, along with the header totals and "− A gastar" in the summary. Verify with `pnpm typecheck` and a hand check against the spec's "The Budgets group" and "A Budget's row" scenarios at phone and desktop widths.
- [x] 3.2 Add "Orçamento" as a kind in `ItemForm` (Category and amount, with the filtered Category picker), the server actions, and the edit dialog for a Budget. Verify with `pnpm typecheck` and a hand check of "Two Budgets in a row".
- [x] 3.3 Add "Lançar": `budgetFrom(orcamento)` in `_transactions/preset.ts`, which the Transaction form reads with a fallback to a blank Expense. Verify with `pnpm typecheck` and a hand check of "A trip to the feira".
- [x] 3.4 Add the `Difference` component on fulfilled rows and section headers, on past Budgets, and in the past-Period comparison, with the never-fulfilled totals shown apart. Verify with `pnpm typecheck` and a hand check of the Difference scenarios and "Last month".
- [x] 3.5 In the copy dialog, list Budgets, show the actual amount or spent total next to the planned one, and handle the `category-planned` and `not-variable` states. Verify with `pnpm typecheck` and a hand check of "Budgets copied", "Power bill above the estimate" and "Budget's Category became Fixed".

## 4. Wrap-up

- [x] 4.1 Run the full suite once: `sg docker -c "docker compose run --rm test"`. Update any existing e2e test whose UI changed, if there is one.

## Workflow follow-up

- `/code-review` against the branch point, then `/openspec-archive-change add-budgets`, then `/retro`.
