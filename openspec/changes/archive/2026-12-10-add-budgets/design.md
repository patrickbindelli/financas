# Design

## Context

This change follows the patterns `add-plan` set:
- A `*_guard` trigger raises named exceptions.
- `src/lib/plan` maps those exceptions to pt-BR messages from `messages.ts`.
- The rules that are easy to get wrong live as pure functions in `src/lib/plan`, and the page never adds up amounts itself.

Since `self-hosted-postgres`:
- Tables live in `src/db/schema.ts`, and their migration comes from `pnpm db:generate`.
- Rules are hand-written `--custom` migrations.
- Integration tests run against PGlite with the real migrations (`tests/integration/db.ts`, which also has the `app.skip_plan_window` helper).

`CODING_STANDARDS.md` › "A database rule covers every write path" applies twice here: the Budget's Category rules, and the Category's Budget rule.

See proposal.md for scope and `specs/` for behaviour.

## Goals / Non-Goals

**Goals:**
- The database refuses every Budget the spec forbids, and every Category change that would strand a Budget, including when the two Partners write at the same time.
- "Spent", the Projected leftover with Budgets, and the Difference are pure functions, so the page, the summary and the copy picker can't disagree.

**Non-Goals:**
- Showing Budgets anywhere other than `/plano`.
- Storing "spent". It is computed on read: a Period has at most about fifteen Budgets.
- UI tests (CLAUDE.md › Testing).

## Decisions

### A `budgets` table, not a fourth `planned_item_kind`
`budgets(id, period date check (day = 1), category_id → categories not null on delete restrict, amount bigint check (> 0), copied_from → budgets unique on delete set null, created_at, updated_at)`, with `unique (period, category_id)` named `budgets_one_per_category`.

*Alternative:* a `budget` kind on `planned_items`, which would reuse the window guard and `copied_from`. Rejected:
- A Budget has no date, name or link. Every `planned_items` rule (the date rule, `transaction_fulfils`, `itemState`, the link triggers) would need a "not for budgets" branch.
- The glossary says a Budget is not a Planned item. A separate table keeps the code saying the same thing.

The cost is a second guard and a second copy path. Both are small.

### `budgets_guard` (before insert, update, delete)
- **Window:** the same rule and the same `app.skip_plan_window` escape hatch as `planned_items_guard`. It raises `plan_period_closed`, so the message is shared.
- **Opening balance:** without one, it raises `opening_balance_missing`.
- **Fixed fields:** `period` and `copied_from` can't change (`plan_item_fixed`).
- **Copy source:** `copied_from` must be a Budget in the previous Period (`plan_copy_source`).
- **Category:** on insert, or when `category_id` changes, it locks the Category row `for update` and then refuses:
  - an archived Category (`category_archived`),
  - a Fixed one (`budget_category_fixed`),
  - the Card bill's (`budget_category_card_bill`).
  
  A Budget keeps its Category on an unrelated edit, so a past Budget whose Category later became Fixed or was archived stays as it was.

### `categories_guard` gains the Budget rule
On update, when `kind` becomes `fixed` or `archived_at` becomes non-null, it raises `category_budgeted` if a Budget for this Category exists in the Current or next Period. The Category row is already locked by its own update, and `budgets_guard` locks it before checking. Either the Budget insert or the Category change waits for the other, so neither slips past.

`src/lib/categories`' `failure()` maps every 23514 to `categoryProtected` today. It has to tell `category_budgeted` apart first, giving a message like "Esta categoria tem orçamento no mês atual ou no próximo. Exclua o orçamento antes."

### What a Budget has spent
`listBudgets(db, period)` returns each Budget with its Category chip, and with `spent` from one aggregate query: `sum(amount)` over `transactions` where `kind = 'expense'`, the Budget's `period`, the Budget's `category_id`, and `planned_item_id is null`, grouped by Category. Amounts are signed per ADR 0004: a refund is a negative Expense.

*Alternative:* derive it in TypeScript from `listPeriod`. Rejected because it means loading every Transaction of the Period just to sum one column.

### Pure functions in `src/lib/plan`
- `budgetLeft(budget) = max(amount − spent, 0)`. `overspent(budget) = max(spent − amount, 0)`.
- `projectedParts(leftover, items, budgets)` gains `toSpend`, the sum of `budgetLeft`. `projected` subtracts it. `projectedLeftover` follows.
- `difference(item)`, for a fulfilled item, is signed by its effect on the Leftover: `actual − planned` for an income, and `planned − actual` for a bill or a contribution. It is null while the item is pending.
- `budgetDifference(budget)` is `amount − spent`. The page shows it only when the Period is before the Current one.
- `planSummary` gains, per kind, `fulfilledPlanned` and `difference` (the sum over fulfilled items), plus a `budgets` entry `{ planned, spent, left, difference }`. The past-Period view and the group headers read from it.
- A tone helper for the UI: positive is `done`, negative is `late`, and a contribution is always neutral.

### Copying
`copyChoicesFrom` takes the previous Period's Budgets as well. A Budget's state is:
- `copied`, when a Budget in this Plan has its `copied_from`,
- `category-planned`, when this Plan already has a Budget for the Category,
- otherwise `available`.

`archived` gets a third reason, `not-variable`, for a Category that is now Fixed. It is treated like an archived one: choose another Category or discard.

`copyFromPrevious` inserts Planned items and Budgets in one database transaction, so it's still all or nothing. Choices name either kind by `sourceId`. A Budget's replacement Category travels in `categoryId`, as a bill's does.

The picker shows each fulfilled item's `link.amount` and each Budget's `spent` next to the planned amount. Nothing new is fetched for this: `listPlan` and `listBudgets` already carry both.

### Interface
- **`SECTIONS`/`PLACEMENT`:** "Orçamentos" goes in the wide column, after "Contas". On phones the order is Receitas, Contas, Orçamentos, Reservas.
- **`BudgetRow`:**
  - the `CategoryChip`, a thin progress bar (the `done` token, or `late` when overspent, capped at 100% width), and the amount line,
  - an outline "Lançar" button linking to the Transaction form with `?orcamento=<id>`,
  - `ItemMenu`'s Editar and Excluir.
- **Preset:** `budgetFrom(orcamento)` validates a UUID, like `plannedItemFrom`. The form loads the Budget and presets `{ kind: "expense", categoryId, period }`. If the Budget is gone, the Category is archived or the Period is no longer editable, it falls back to a blank Expense.
- **Add form:** `ItemForm` gains the kind "Orçamento". It hides the name and date fields, and filters the Category picker to Variable Categories, excluding the Card bill's and the Categories already budgeted this Period. It calls `createBudget`/`updateBudget` through new server actions in `plano/actions.ts`.
- **Difference:** a small `<Difference value tone />` component in the row's amount column and the section header. It renders "+R$ 10,00" or "−R$ 32,00" (a true minus sign, as `SignedAmount` does), and nothing when the value is zero.
- **Summary:** the sum gains "− A gastar".
- **Past-Period view:** this uses the new `planSummary` fields: fulfilled planned against actual with the Difference, and then the "não paga", "não recebida" or "não guardada" total.

### Test seams
TDD these with `/tdd`, and only these:
1. **Database rules** (`tests/integration/budgets-db.test.ts`):
   - the Budget's shape (Fixed, Card bill and archived Categories refused, one per Category per Period, positive amount),
   - the window and the fixed fields,
   - the Opening balance,
   - the copy source,
   - the Category change on edit,
   - `categories_guard` refusing a change to Fixed or an archive while the Current or next Period has a Budget, and allowing both when only a past one does.
2. **Spent** (`tests/integration/budgets.test.ts`): `listBudgets`' `spent` against the spec's "What a Budget has spent" scenarios: several purchases, a refund, a linked Expense excluded, another Period excluded.
3. **`src/lib/plan` pure functions** (`plan.test.ts`): `projectedParts` with Budgets (partly spent, overspent), `difference` per kind, `budgetDifference`, and the `planSummary` group Difference (the spec's "Bills so far" and "Last month").

## Risks / Trade-offs

- **[Risk] "Spent" disagrees with the Leftover.** → Both sum the same signed Expense amounts. The spent query reads `transactions` directly, not the Leftover view, and the scenarios in seam 2 pin it.
- **[Risk] The Category picker offers a Category the database then refuses.** Another Partner may have budgeted it meanwhile. → The `23505` on `budgets_one_per_category` maps to "Esta categoria já tem orçamento neste mês".
- **[Trade-off] A past Budget can point at a Category that is now Fixed or archived.** That is history and stays visible as it was. Only copying asks for a replacement.
- **[Trade-off] The Difference ignores pending items,** so early in the month a group can read +R$ 0 while a large bill is still unpaid. This is what was decided: the "Falta pagar" total already shows what's pending.

## Migration Plan

Two migrations: a generated one for `budgets`, and a custom one for `budgets_guard` and the `categories_guard` change (`create or replace function`). A Budget is deleted like a Planned item, so it gets no `refuse_partner_delete` trigger. They run on deploy, like the earlier ones. Rolling back means redeploying the previous build: it doesn't read `budgets`, so the table can stay.
