# Tasks

Test seams (design.md › Test seams) are driven with `/tdd`. Nothing else gets new tests. Start Supabase with `sg docker -c "pnpm exec supabase start"`, and apply migrations with `sg docker -c "pnpm exec supabase db reset"`.

## 1. Reserves in the database

- [x] 1.1 Add a migration that only adds `contribution` and `withdrawal` to `transaction_kind`. Verify that `supabase db reset` applies it cleanly
- [x] 1.2 With `/tdd`, write `tests/integration/reserves-db.test.ts` one slice at a time, adding each part of the second migration (design.md › `reserves` and `balance_adjustments` tables, Contributions and Withdrawals are rows in `transactions`, One `reserve_balances` view, Archived Reserves) as its test goes red:
  - Reserve name uniqueness among active Reserves, a negative Starting balance rejected, and no Reserve without an Opening balance,
  - the Contribution and Withdrawal shape: a Reserve is required, the amount must be positive, and a Category, Earner or Spender is refused,
  - archived Reserves: a new Contribution, a move to one, an amount change and any Balance adjustment are refused; a description edit passes; archiving with a non-zero balance is refused,
  - Balance adjustment date rules, a zero amount refused, and an Opening balance date later than the earliest adjustment refused,
  - the non-negative balance across every write path in the `reserves` spec's "A Reserve's balance never goes below zero" scenarios, plus a downward adjustment, deleting an upward adjustment and lowering the Starting balance,
  - an anonymous client and an authenticated non-Partner can't read or write `reserves` or `balance_adjustments`, and nobody can delete a Reserve.

  Verify with `pnpm test:integration tests/integration/reserves-db.test.ts`
- [x] 1.3 With `/tdd`, extend `tests/integration/transactions-db.test.ts` with the totals: the `periods` scenarios (Leftover with Contributions and a Withdrawal, a Withdrawal covering a Shortfall, the `reserves` column) against `period_totals`; the `shared-account` scenarios (Contributions and Withdrawals, below zero) against `expected_balance`; and a Balance adjustment and a Starting balance changing neither. Update `signed_amount` and `period_totals` until they pass
- [x] 1.4 Extend the appearance test in `tests/integration/categories-db.test.ts` so it saves every colour and icon key on a Reserve as well. Verify that it passes

## 2. Domain modules

- [x] 2.1 With `/tdd`, write `src/lib/reserves/reserves.test.ts` for `adjustmentFrom` (yield, loss, zero) and `historyOf` (newest first, ties broken by `created_at`, the balance after each entry, the Starting balance last, a negative running balance shown as it is), then implement them. Verify with `pnpm test:unit src/lib/reserves`
- [x] 2.2 With `/tdd`, extend `src/lib/transactions/display.test.ts`: "Guardado em <Reserve>" and "Resgatado de <Reserve>" fallbacks, and `matchesPartner` true for Contributions and Withdrawals for either Partner. Verify with `pnpm test:unit src/lib/transactions`
- [x] 2.3 Implement the rest of `src/lib/reserves` (list with balances, get, create, update, archive, restore, record, update and delete adjustments), with pt-BR messages in `src/lib/messages.ts` for `reserve_negative_balance`, `reserve_archived`, `reserve_not_empty`, a duplicate name and an unchanged balance. Write `tests/integration/reserves.test.ts` with one test per wrapper for its error mapping, as `categories.test.ts` does. Verify with `pnpm test:integration tests/integration/reserves.test.ts`
- [x] 2.4 Extend `src/lib/transactions` with the two kinds, `reserveId` and the Reserve on a listed Transaction, and `reserves` in `Totals`. Map the new database exceptions. Verify with `pnpm typecheck` and `pnpm test:integration tests/integration/transactions.test.ts`

## 3. Shared components and standards

- [x] 3.1 Generalise `CategoryChip` into an appearance chip, keeping the `CategoryChip` export, and add a `ReserveCombobox` sorted by name. Verify with `pnpm typecheck`
- [x] 3.2 Add the `contribution`, `withdrawal` and `reserve` kinds to `SignedAmount` (design.md › Interface), show "Reservas" in `PeriodTotals` when it is non-zero, and update "Amounts are coloured by meaning" in `CODING_STANDARDS.md` to describe them. Verify with `pnpm typecheck` and by reading the standard against the `transactions` spec's listing requirement

## 4. Recording Contributions and Withdrawals

- [x] 4.1 Extend `TransactionForm` and its draft hook: the Despesa / Receita / Reserva toggle, Guardar / Resgatar, the Reserve picker, keeping the kind after a save and clearing the Reserve, and the `reserva` and `tipo` query parameters on `/adicionar` and `/transacoes?novo=1`. Verify with `pnpm typecheck`, then check quick-add by hand against the `transactions` spec's Quick-add and Undo scenarios
- [x] 4.2 Extend the desktop entry row and in-place editing with the "Reserva" cells. Verify with `pnpm typecheck`, then check by hand against the "Contribution in the entry row" scenario
- [x] 4.3 Update `transaction-row` and the details screen: the Reserve chip with "(arquivada)", both avatars, the neutral signed amount and "Lançado por". Verify with `pnpm typecheck` and by hand against the listing scenarios

## 5. Reserves screens

- [x] 5.1 Build `/reservas`: Reserve cards with balance, "Guardar" and "Resgatar", the total, the archived filter, the empty state, and the "Nova reserva" dialog with name, appearance and Starting balance. Add "Reservas" to `MainNav`. Verify with `pnpm typecheck`, then check by hand on a phone width and a desktop width
- [x] 5.2 Build `/reservas/[id]`: the history with running balances, "Ajustar saldo" with the yield or loss preview, editing and deleting an adjustment, and the "⋯" menu (rename, appearance, Starting balance, archive or restore, with archiving unavailable and explained when the balance isn't zero). Verify with `pnpm typecheck`, then check by hand against the `reserves` spec's history and adjustment scenarios
- [x] 5.3 Add the Reserves card to Início, shown only with an active Reserve. Verify with `pnpm typecheck`, then check by hand with and without Reserves

## 6. Integration

- [x] 6.1 Run `pnpm exec openspec validate add-reserves --strict` and fix any finding
- [x] 6.2 Run the full suite once with `pnpm test:all`. Existing e2e tests that assert the nav or the kind toggle may need their selectors updated. Verify it is green

## Workflow follow-up

- `/code-review` against this change's branch point. The Spec axis is `proposal.md` and the spec deltas.
- Archive with `/openspec-archive-change`. At archive time, update the `transactions` spec's Purpose to mention Contributions and Withdrawals.
- `/retro` before clearing context.
