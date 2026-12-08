# Proposal

## Why

The couple sets money aside in Reserves (the caixinha, the emergency reserve, investments), but the app can only record Incomes and Expenses. Moving money into a Reserve today has to be left out, which makes the Expected balance wrong, or recorded as an Expense, which makes the Leftover and spending by Category wrong. The Plan (Planned contributions) and Closing (the Leftover that funds Allowances) both need Reserves first, and Reserves are the smallest of the three.

## What Changes

- **Reserves**: a Partner creates a Reserve with a name, a colour and an icon from the Category appearance set, and a Starting balance (default R$ 0,00) for money it already held before the app. The Starting balance is not a Contribution and counts as held since the Opening balance date. Reserves can be renamed, restyled and archived once their balance is zero. They are never deleted, and they can be restored.
- **Contributions and Withdrawals** are two new Transaction kinds. They follow every Transaction rule (no future date, nothing before the Opening balance, a Period that can move by one) and always have a positive amount. They belong to the couple: no Earner or Spender, shown with the "Casal" avatars, and the Recorder still appears as "Lançado por". The app refuses new ones for an archived Reserve.
- **Balance adjustments** correct a Reserve's balance for yields or losses. A Partner enters the real balance and a date, and the app stores the difference. An adjustment has no Period and touches neither the shared account nor the Leftover. It can be edited, as a difference, and deleted. An adjustment of zero is refused.
- **A Reserve's balance never goes below zero**. Any save that would leave today's balance negative is refused, whether it's a Withdrawal, an edit, a delete, a Balance adjustment or a Starting balance change.
- **Totals**: the Leftover subtracts net Contributions, and the Expected balance subtracts Contributions and adds Withdrawals. Period totals gain a "Reservas" line between Despesas and Sobra when it is non-zero. Spending by Category leaves Reserves out.
- **Screens**:
  - A "Reservas" navigation item. `/reservas` lists the Reserves with their balances and the total, with archived ones behind a filter, and "Nova reserva" as its primary action.
  - Each Reserve card has "Guardar" and "Resgatar" shortcuts.
  - `/reservas/[id]` shows the Reserve's history with a running balance, and "Ajustar saldo".
  - The Transaction form and the desktop entry row get a third kind, "Reserva", with a Guardar / Resgatar choice and a Reserve picker.
  - Início gets a Reserves card once a Reserve exists.
- **Coding standard**: "Amounts are coloured by meaning" gains the Contribution and Withdrawal case: the normal text colour, with "−" and "+".
- Out of scope: Planned contributions (the Plan), Allowance payouts (Closing), savings targets, and transfers between Reserves (recorded as a Withdrawal plus a Contribution).

## Capabilities

### New Capabilities
- `reserves`: Reserves, their Starting balance, balance, Balance adjustments, archiving, the Reserves screens and the Reserves card on Início.

### Modified Capabilities
- `transactions`: the Contribution and Withdrawal kinds. This covers their shape and amount, the form and entry row, listing (chip, avatars, fallback description), filtering, the Recorder, and quick-add's undo and kind memory.
- `periods`: the Leftover subtracts net Contributions, Period totals show "Reservas", and spending by Category leaves Reserves out.
- `shared-account`: the Expected balance counts Contributions and Withdrawals, and the home page summary includes the Reserves card.

## Impact

- **Database**: new `reserves` and `balance_adjustments` tables. `transaction_kind` gains `contribution` and `withdrawal`, and `transactions` gains a `reserve_id`. The guard trigger gets the new rules, and `period_totals` and `expected_balance` are updated. No ADR conflict: ADR 0004's signed sums still hold, because Expenses remain the only kind with negative amounts.
- **Code**: a new `src/lib/reserves` module. `src/lib/transactions` (kinds, display, validation), `TransactionForm`, the desktop entry row, `transaction-row`, `PeriodTotals`, `SignedAmount`, `MainNav`, Início, and `messages.ts`.
- **Docs**: `CODING_STANDARDS.md` › Interface › amount colours. `GLOSSARY.md` was already updated during grilling.
