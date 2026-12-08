# Design

## Context

This change follows the patterns `add-transactions` set (see its archived design):
- One `transactions` table with a `kind` enum, check constraints tying each kind's shape, and a `transactions_guard` trigger that enforces the date and Period rules and raises named exceptions. `src/lib/transactions` maps those exceptions to pt-BR messages.
- Every sum goes through `public.signed_amount(kind, amount)`, in the `period_totals` and `expected_balance` views (ADR 0004).
- Categories carry a `color` and an `icon` from fixed sets, checked in SQL and listed in `src/lib/categories/appearance.ts`, with an integration test that saves every key.
- `TransactionForm` serves quick-add, the desktop dialog and the edit screen. The desktop entry row is a separate keyboard-first row in the timeline.

See proposal.md for the scope and the specs for the behaviour.

## Goals / Non-Goals

**Goals:**
- The database enforces every Reserve rule, including the non-negative balance, so no form or race can store a Reserve below zero.
- A Reserve's balance is computed in one SQL view, used both by the screens and by the rule that keeps it non-negative.
- Contributions and Withdrawals reach every existing total through `signed_amount`, with no second code path.

**Non-Goals:**
- Showing a Reserve's balance as of a past date, or charts. The running balance in the history is the only per-date figure.
- Planned contributions, Allowance payouts and savings targets.
- E2E coverage for the new screens (CLAUDE.md › Testing: no UI tests unless asked).

## Decisions

### Contributions and Withdrawals are rows in `transactions`
`transaction_kind` gains `contribution` and `withdrawal`, and `transactions` gains `reserve_id uuid null → reserves on delete restrict`. A new shape check requires `reserve_id`, `amount > 0`, and no `category_id`, `earner_id` or `spender_id` for these kinds. The existing Income and Expense checks gain `reserve_id is null`.

`signed_amount` returns `-amount` for a Contribution and `+amount` for a Withdrawal, so `expected_balance` and `period_totals.leftover` change with no other edits. `period_totals` gains a `reserves` column (Contributions minus Withdrawals), which `PeriodTotals` shows as "Reservas" when it is non-zero. The `expenses` column and `category_use` already filter on `kind = 'expense'`, so spending by Category leaves Reserves out.

The `alter type ... add value` statements go in a migration of their own, before any migration that uses the new values. Postgres can't use an enum value in the same transaction that added it.

*Alternative:* a separate `reserve_movements` table. Rejected: the Transactions list, the Period rules, the Leftover and the Expected balance would each need a union. Q2 of the grilling settled that these moves are Transactions.

### `reserves` and `balance_adjustments` tables
- `reserves(id, name, color, icon, starting_balance bigint not null default 0 check (>= 0), archived_at timestamptz null, created_at, updated_at)`. A unique index on `lower(btrim(name)) where archived_at is null` gives the Categories' name rule. `color` and `icon` get the same check lists as `categories`, and the appearance test in `categories-db.test.ts` saves every key on a Reserve too.
- `balance_adjustments(id, reserve_id → reserves, amount bigint not null check (<> 0), date date, created_by, created_at, updated_at)`. The table has no `period` column, by design: an adjustment has no Period.

RLS follows Categories: Partners select, insert and update Reserves, and delete is revoked. Partners can select, insert, update and delete Balance adjustments.

A `balance_adjustments_guard` trigger applies the Transaction date rules (no future date, no date before the Opening balance, no adjustment without an Opening balance), fills in `created_by`, and refuses any write to an archived Reserve. `opening_balance_guard` also refuses an Opening balance date later than the earliest Balance adjustment.

Creating a Reserve requires an Opening balance, because the Starting balance counts as of its date. A `reserves_guard` trigger raises `opening_balance_missing`, the same error Transactions use.

### One `reserve_balances` view, one balance rule
`reserve_balances(reserve_id, balance)` is the Starting balance plus the signed Contributions and Withdrawals plus the adjustments. It is a `security_invoker` view. Every screen reads balances from it.

The non-negative rule is a `SECURITY DEFINER` function `public.assert_reserve_not_negative(reserve_id)`. It locks the Reserve row (`select ... for update`), then reads the balance and raises `reserve_negative_balance` if it is below zero. `AFTER` row triggers call it:
- on `transactions`, for `new.reserve_id` and `old.reserve_id` on insert, update and delete, which covers moving a Contribution between Reserves and deleting one,
- on `balance_adjustments`, on insert, update and delete,
- on `reserves`, when `starting_balance` changes.

The row lock serialises two Partners withdrawing at the same moment, so the second sees the first's Withdrawal.

*Alternative:* a deferred constraint trigger checked at commit. Rejected: every write here is one statement, and a row-level `AFTER` trigger gives the error on the statement that caused it.

### Archived Reserves
`reserves_guard` refuses setting `archived_at` unless the balance is zero (`reserve_not_empty`). On restore, the unique index catches a name clash, and the module maps it to the same message as Categories.

`transactions_guard` refuses, with `reserve_archived`:
- a Contribution or Withdrawal inserted for an archived Reserve, or moved to one,
- a change of amount on one whose Reserve is archived.

An unchanged Reserve with other fields edited passes, mirroring `category_archived`.

### `src/lib/reserves`
A module shaped like `src/lib/categories`: it takes the Supabase client, validates with zod, and returns `{ ok, error }`. It holds:
- `listReserves` (with balances from the view), `getReserve`, `createReserve`, `updateReserve` (name, appearance, Starting balance), `archiveReserve` and `restoreReserve`.
- `recordAdjustment(realBalance, date)`: the server action reads the current balance from the view at save time and stores `realBalance − balance`. A difference of zero returns `messages.adjustmentUnchanged` without writing. `updateAdjustment` and `deleteAdjustment` work on the stored difference.
- Pure functions, unit tested:
  - `adjustmentFrom(real, current)` gives the difference and whether it is a yield or a loss, for the preview.
  - `historyOf(startingBalance, entries)` orders entries newest first by date and then by `created_at`, and attaches the balance after each one, with the Starting balance last.

Contributions and Withdrawals are still written through `src/lib/transactions`, whose input gains `reserveId` and whose zod schema gains the two kinds.

### Interface
- **`ReserveChip`**: `CategoryChip` takes `{ name, color, icon }` already. It is renamed to an `AppearanceChip`, exported under both names, so Reserves reuse it without duplicating the colour classes. `ReserveCombobox` reuses `CategoryCombobox`'s list, sorted by name.
- **`SignedAmount`** gains `contribution` ("−", normal colour) and `withdrawal` ("+", normal colour) kinds, and the "Amounts are coloured by meaning" standard in `CODING_STANDARDS.md` is updated to match. In a Reserve's history the sign flips, since money moving *into the Reserve* is the coming-in side: a Contribution is "+", a Withdrawal "−", a yield `text-income` "+" and a loss normal "−". This view uses a separate `reserve` amount kind, so the two perspectives can't be mixed up by accident.
- **`TransactionForm`**: the kind toggle becomes Despesa / Receita / Reserva. "Reserva" shows a Guardar / Resgatar segmented control and the Reserve picker in place of the Category and Spender controls. `?reserva=<id>&tipo=guardar|resgatar` on `/adicionar` and on `/transacoes?novo=1` preselects them for the card shortcuts. The draft hook keeps the kind and the Guardar / Resgatar choice after a save, and clears the Reserve.
- **Desktop entry row**: the kind cell cycles through the three kinds. For "Reserva", the Category and Spender cells are replaced by a Guardar / Resgatar cell and a Reserve cell.
- **`transaction-row`**: the Reserve chip and both avatars for the new kinds. `describeTransaction` gains the "Guardado em" and "Resgatado de" fallbacks, and `matchesPartner` returns true for both kinds.
- **Pages**: `/reservas` (cards, total, an "Arquivadas" toggle in the URL as `?arquivadas=1`, a "Nova reserva" dialog), and `/reservas/[id]` (history, "Ajustar saldo" dialog, "⋯" menu). `MainNav` gains "Reservas" between "Transações" and "Categorias". On the phone's bottom bar this makes five evenly sized items. `MainNav` puts the first two links before "Adicionar", so the action stays in the middle with two links on each side. Início adds a `ReservesCard` after the totals when `listReserves` returns any active Reserve.

### Test seams
TDD these with `/tdd`, and only these:
1. **Database rules** (`tests/integration/reserves-db.test.ts`): the Contribution and Withdrawal shape, archived-Reserve refusals, the Balance adjustment date rules, the Opening balance vs adjustment date, and the non-negative balance across every write path in the `reserves` spec's scenarios. That covers Withdrawal, deleting a Contribution, moving a Contribution between Reserves, a downward adjustment, deleting an upward adjustment, lowering the Starting balance, and the backdated Withdrawal that passes.
2. **Totals** (extend `tests/integration/transactions-db.test.ts`): `period_totals` and `expected_balance` with Contributions, Withdrawals and adjustments, per the `periods` and `shared-account` scenarios.
3. **`src/lib/reserves` pure functions** (`reserves.test.ts`): `adjustmentFrom` and `historyOf`, with ordering on equal dates.
4. **`src/lib/transactions/display`** (extend `display.test.ts`): the fallback descriptions and `matchesPartner` for the new kinds.

The module's server-side wrappers (create, archive, record adjustment) get one integration test each in `tests/integration/reserves.test.ts` for the error mapping, as `categories.test.ts` does.

## Risks / Trade-offs

- [A Starting balance is undated, so a Reserve added months late looks as if it held its money since the Opening balance] → Accepted in the grilling (Q4). Only the per-date running balance in the history is affected, and nothing else reads past balances yet.
- [Only the current balance is checked, so a backdated Withdrawal can make the running balance negative on an earlier date in the history] → Accepted in the grilling (Q5). The history shows the negative figure as it is, without hiding it.
- [The balance trigger runs a sum per write] → A Reserve has at most a few hundred rows. The row lock is held only for the statement.
- [`ALTER TYPE ... ADD VALUE` can't be rolled back in a down migration] → Rollback leaves the enum values unused, which is harmless.
- [The phone bottom bar grows to five items] → Accepted. Categories are rarely used, so if it's cramped a later change can move them under the account menu.
- [Colour and icon check lists are copied from `categories`] → The appearance integration test saves every key on both tables, as it does today for Categories.

## Migration Plan

New migrations only:
1. `transaction_kind` gains its two new values, in a migration of its own.
2. `reserves`, `balance_adjustments`, `transactions.reserve_id`, the shape checks, the triggers, `reserve_balances`, and the updated `signed_amount` and `period_totals`.

No existing row changes: every current Transaction is an Income or an Expense with `reserve_id` null. Deploy with `supabase db push` as usual. Rolling back means dropping the new tables, the column and the view, and restoring the two functions.
