# Design

## Context

This change follows the patterns `add-transactions` and `add-reserves` set:
- Each table has check constraints for each kind's shape, and a `*_guard` trigger raises named exceptions. The `src/lib/<module>` wrappers map those exceptions to pt-BR messages from `messages.ts` and return `{ ok, error }`.
- A Period is stored as the first day of the month it's named after. `public.period_of(date)` and `periodOf` in `src/lib/dates` agree, and the integration tests check that they do.
- `TransactionForm` serves quick-add, the desktop dialog and the edit screen, and presets come from the URL (`?reserva=…&tipo=…`, see `_transactions/preset.ts`).
- `CODING_STANDARDS.md` › "A database rule covers every write path": a rule about a parent row is enforced on every write path, under a lock on that row.

See proposal.md for the scope and `specs/plan/spec.md` for the behaviour.

## Goals / Non-Goals

**Goals:**
- The database enforces the link rules from both sides, so no form and no race between the two Partners can leave a Transaction linked to an item it can't fulfil.
- Recording a Planned item writes the Transaction and its link in one statement.
- The rules that are easy to get wrong without a database (date shifting, the Projected leftover, planned against actual) are pure functions in `src/lib`.

**Non-Goals:**
- Budgets, and cash-flow ordering (the next two changes). The table leaves room for them but doesn't anticipate their columns.
- Showing on the Transactions page which Transactions fulfil an item.
- UI tests (CLAUDE.md › Testing).

## Decisions

### One `planned_items` table with a `kind`
`planned_items(id, period date check (day = 1), kind planned_item_kind ('income' | 'bill' | 'contribution'), name text null, amount bigint check (> 0), date date, earner_id → partners, category_id → categories, reserve_id → reserves, copied_from → planned_items on delete set null, created_at, updated_at)`.

Shape checks per kind mirror `transactions`:
- An income has a name and an Earner.
- A bill has a name and a Category.
- A contribution has a Reserve and no name. The UI shows the Reserve's name.

Supporting indexes and keys:
- A unique index on `(period, reserve_id) where kind = 'contribution'` gives one Planned contribution per Reserve.
- `copied_from` is unique, so a source item can be copied only once while its copy exists. Deleting the copy removes the row that held the value, so the source can be copied again.
- An index on `period`.

RLS follows `transactions`: Partners select, insert, update and delete.

*Alternative:* three tables, one per kind. Rejected: the Plan page, the copy picker and the Projected leftover all read every kind together, and every query would need a union.

### `planned_items_guard` (before insert, update, delete)
- **Opening balance:** it raises `opening_balance_missing` when there's none.
- **Editable window:** on every operation it raises `plan_period_closed` unless the row's period is `period_of(today)` or the one after. On update it checks both `old` and `new`. Writes made with the service-role key skip this one check. Only test setup and cleanup use that key, never the app, and they need items in past Periods.
- **Fixed fields:** `period`, `kind` and `copied_from` can't change on update, which raises `plan_item_fixed`. The one exception is `copied_from` becoming null, which is what `on delete set null` does when the source item is deleted.
- **Date:** it raises `plan_date_too_far` unless the date's Period is within one of `period`. The arithmetic is the same as `transactions_guard`'s.
- **Archived Category or Reserve:** on insert, or when one of them changes, it raises `category_archived` or `reserve_archived`. These are the existing error names.
- **Copies:** `copied_from` must point to an item in the Period just before. Otherwise it raises `plan_copy_source`.
- **Link check:** on an update that changes `reserve_id`, it raises `plan_link_mismatch` if a linked Contribution goes to another Reserve. Postgres already holds this row's lock during the update, and the Transaction side takes the same lock (below), so the two can't pass each other. This check is a trigger of its own, `planned_items_link_guard`, in the second migration, because it reads `transactions.planned_item_id`.

### The link is `transactions.planned_item_id`
`transactions` gains `planned_item_id uuid null unique → planned_items on delete set null`.
- The unique constraint makes a link one-to-one with no further code.
- Deleting a Transaction ends its link, because the column goes with the row.
- Deleting a Planned item sets the column to null, so the Transaction stays.

A new `transactions_plan_link` trigger runs before insert or update on `transactions` whenever `planned_item_id` is not null. It locks the item (`select … for update`), then checks that the Transaction qualifies:
- same kind (income → `income`, bill → `expense` with `amount > 0`, contribution → `contribution`),
- `period` equal to the item's,
- and for a contribution, the same `reserve_id`.

What happens when the Transaction doesn't qualify depends on the write:
- **Moving a link** (an update from one item straight to another): it raises `plan_link_taken`. A Transaction is unlinked first.
- **A new link** (an insert, or an update that changes `planned_item_id`): it raises `plan_link_mismatch`. It also raises `plan_period_closed` when the item's Period is before the Current Period, so a past Plan can't gain links.
- **An existing link** (an update that changes kind, period, amount or Reserve): the trigger sets `planned_item_id := null` and lets the write through. That's the spec's "the link ends", with no second statement.

*Alternative:* `planned_items.transaction_id`. Rejected for three reasons:
- "Registrar" would need two writes (insert the Transaction, then update the item), which is either non-atomic or a new RPC.
- A deleted Transaction would leave a dangling reference unless it had its own `set null` path.
- The "link ends" rule would have to update a second table from a Transaction trigger.

### Registrar, Vincular, Desvincular
- **Registrar:** it links to `/adicionar?plano=<id>` on phones and `/transacoes?novo=1&plano=<id>` on desktop. `presetFrom` gains the `plano` parameter, and the page loads the item and builds a `DraftPreset` with kind, amount, description, and Earner, Category or Reserve. The date stays today. `TransactionInput` gains an optional `plannedItemId`, which `createTransaction` writes in the same insert. If the item's Category or Reserve is archived, the preset leaves that field empty, and the form's existing "required" validation asks for one.
- **Vincular:** `src/lib/plan` lists candidates: Transactions of the item's Period, of the matching kind, with `planned_item_id is null`, and for a contribution the same Reserve. For a bill, refunds are left out. Choosing one runs `update transactions set planned_item_id = :item where id = :tx and planned_item_id is null`. If no row matches, the module returns `messages.planLinkTaken`.
- **Desvincular:** it sets `planned_item_id = null` on the Transaction. Past Plans don't offer it in the UI. The database doesn't block it, because clearing a link is also what the trigger does on a move. This is accepted (see Risks).

### Copying
`copyFromPrevious(period, choices)` inserts every chosen copy in one `insert … values (…), (…)` statement, so a copy is all or nothing. Each choice carries the source id and, for an archived Category or Reserve, the replacement the Partner picked. Discarded items aren't sent. The new date comes from `nextPeriodDate(date)` in `src/lib/dates`:
- Find the Period P that `date` falls in.
- If `date` is P's first day, return P+1's first day.
- Otherwise add one calendar month (the same day of the month), and clamp to P+1's last day if that day doesn't exist or falls past it.

The picker's states (preselected, "já copiado", unavailable, archived) come from one module function. It reads the previous Period's items, the current items' `copied_from`, and the current Plan's Reserves.

### `src/lib/plan`
A module shaped like `src/lib/reserves`:
- **Database functions:** `listPlan(period)` returns items with their linked Transaction's id and amount. Also `createPlannedItem`, `updatePlannedItem`, `deletePlannedItem`, `linkCandidates`, `link`, `unlink`, `copyChoices` and `copyFromPrevious`.
- **Pure functions, unit tested:**
  - `projectedLeftover(leftover, items)`: the Leftover plus pending incomes, minus pending bills and pending contributions.
  - `planSummary(items)`: planned and actual totals per kind, for a past Period.
  - `itemState(item, today)`: `pending`, `late` or `fulfilled`, with `late` only for bills and incomes.

### Interface
- **`/plano`:**
  - It uses the Transactions page's `PeriodBrowser` (Opening balance Period … next Period) and three sections (Receitas, Contas, Reservas), each sorted by date.
  - Item rows show the chip, date, planned amount, the real amount when fulfilled, and a state badge, with a "⋯" menu: Registrar, Vincular, Desvincular, Editar, Excluir.
  - The page header has "Novo item" and "Copiar do mês anterior". An empty Plan explains what a Plan is.
  - Past Periods show the planned-against-actual summary and no actions.
  - Without an Opening balance it renders `OpeningBalanceSetup`, as Início does.
- **Item dialog:** a kind choice (Receita / Conta / Reserva), then the fields for that kind, reusing `AmountInput`, the Category and Reserve comboboxes and the Earner choice.
- **Copy dialog:** a checklist with the states above. An archived row shows a Category or Reserve combobox and "Descartar". Confirming stays disabled until every chosen archived row is resolved.
- **Início:** `PeriodSummary` gains a "Sobra prevista" line under the totals, with a link to `/plano`, when the Current Period has items.
- **`MainNav`:** `links` gains Plano. On phones, the bar shows Início, Transações, Adicionar, Plano and a "Mais" button that opens a bottom `Sheet` (shadcn's sheet, built on the existing dialog primitive, so no new dependency) listing Reservas and Categorias. "Mais" is marked current when the path is in the sheet. On desktop, the sidebar lists all five links. Theme and sign-out stay where they are.

### Plano refinements
Decided after the first build, from use with real data.
- **Layout:** bills hold most of a month's items, so on desktop they take the wide column (3fr) and incomes stack over contributions in the narrow one (2fr). The order is fixed rather than following each month's counts, so nothing moves between Periods. Phones keep one column: incomes, bills, contributions.
- **Group totals:** each section's header shows its planned total and what's still pending ("Falta pagar", "Falta receber", "Falta guardar"). The summary shows the Projected leftover as a sum: "Sobra até agora" + "A receber" − "A pagar" − "A guardar" = "Sobra prevista", from `projectedParts` in `src/lib/plan`, so the page never adds amounts itself.
- **Quick recording:** a pending item's row has an outline button ("Pagar", "Receber", "Guardar") that opens a small popover with the amount, prefilled and editable, and "Confirmar". It calls `recordPlannedItem(db, itemId, { amount })`, which builds the `TransactionInput` from the item (today's date, the item's Period, name, and Category, Earner or Reserve) and saves it through `createTransaction` with `plannedItemId`, so every rule and message is the same as the form's. An item whose Category or Reserve is archived shows "Registrar" (the full form) instead. A fulfilled item's actual amount links to `/transacoes/<id>`. The "⋯" menu keeps the rarer actions: Registrar com detalhes, Vincular, Desvincular, Editar, Excluir.
- **Status colours:** three tokens in `globals.css`: `late` (red, a lighter coral in dark mode), `pending` (amber) and `done` (green), each with a soft background for badges. This is an exception to "One accent colour" (`CODING_STANDARDS.md` records it), limited to Planned item states.
- **Labels and dates:** badges in sentence case ("Pendente", "Atrasada", "Não recebida", "Paga", "Recebida", "Guardada", "Já copiado"). Dates on the Plan page and its dialogs show `dd/mm`, via `formatDayMonth` in `src/lib/dates`, because the header names the Period.
- **Adding in place:** a Plan has few items, so opening a dialog for each was tiring. An add card sits under the Period stepper, above the groups: one row on desktop (kind, name or Reserve, amount, Category or Earner, date, "Adicionar"), stacked on phones, where it starts folded behind "Novo item" and opens in place. After saving it clears the name, amount and Category, Earner or Reserve, keeps the kind and date, and focuses the first field. It is the same `ItemForm` as the edit dialog, in an inline layout, so validation and messages don't fork. The dialog is now only for "Editar".
- **Header buttons:** only "Copiar do mês anterior" remains, `outline`, so it doesn't compete with the sidebar's "Adicionar".
- **Later:** "which bill to pay first", by cash windows, is only noted (`.scratch/cash-windows/`). Every Planned item already has a date, which is what it needs.

### Test seams
TDD these with `/tdd`, and only these:
1. **Database rules** (`tests/integration/plan-db.test.ts`):
   - item shapes and the one-contribution-per-Reserve rule,
   - the editable window on insert, update and delete,
   - the date rule, and the fixed fields,
   - link rules from both sides: kind, Period, Reserve, refund, one-to-one, and no new link in a past Period,
   - a link ending on delete, move, kind change and Reserve change,
   - the item's Reserve change refused while it's linked,
   - copy-source rules.
2. **`nextPeriodDate`** (extend `src/lib/dates/dates.test.ts`): every scenario in "Copied dates move one Period", including the year boundary and the date in the Period before.
3. **`src/lib/plan` pure functions** (`plan.test.ts`): `projectedLeftover`, `planSummary` and `itemState`, per the spec's scenarios.

`tests/integration/plan.test.ts` gets one wrapper test each for create, link and copy, for the error mapping, as `reserves.test.ts` does.

## Risks / Trade-offs

- [A link ends silently when its Transaction is moved or re-kinded] → Accepted in grilling. The item shows as pending (or late) on the Plan page, which is where reconciling happens.
- [The database lets a past Plan's link be cleared by hand] → The UI never offers it, and the only other way to clear a past link is changing the Transaction, which ends it anyway. Blocking it would need the trigger to tell an explicit unlink from a move.
- [The editable window is read from `today_in_sao_paulo()`, so a Plan becomes read-only at midnight on the first day of a new Period] → Intended. The previous Period becomes the past.
- [`copied_from` is the only record of copying, and it's lost if the source item is deleted] → The source can only be deleted while it's still editable, that is, while it's the Current Period's Plan and its copy is in the next Period's. The copy then just becomes an ordinary item.
- [The bottom bar changes for existing users] → Reservas and Categorias are one tap further away on phones. Accepted in the proposal.

## Migration Plan

New migrations only:
1. The `planned_item_kind` enum, the `planned_items` table, its checks, indexes, RLS and `planned_items_guard`.
2. `transactions.planned_item_id` and the `transactions_plan_link` trigger.

No existing row changes: every Transaction starts unlinked. Deploy with `supabase db push`. Rolling back means dropping the trigger, the column and the table.
