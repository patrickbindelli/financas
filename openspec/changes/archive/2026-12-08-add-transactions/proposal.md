# Proposal

## Why

The app can sign the Partners in and manage Categories, but it can't record any money yet. Transactions are what every later change (the Plan, Reserves, Closing, charts) counts, so they come next. Recording them has to be fast on a phone, or the couple will stop doing it.

## What Changes

- Partners record **Income** (with an Earner, no Category, always positive) and **Expenses** (with an active Category). A refund is a negative Expense in the original Category (ADR 0004). A Card bill is an ordinary Expense under the Card bill Category (ADR 0002).
- Every Transaction has a date no later than today (São Paulo time), an optional description, and a **Period** worked out from the date. A Partner can move it to the previous or the next Period.
- Either Partner can edit or delete any Transaction. Deleting is permanent and asks for confirmation. Closing doesn't exist yet, so every Period is open.
- An **Opening balance** (an amount and a date) and the **Expected balance** (the Opening balance plus Income minus Expenses since then), so the couple can compare the app with the bank. Transactions dated before the Opening balance are rejected.
- A **quick-add** screen at `/adicionar`, built for the phone: amount first, an Income/Expense switch, an "Estorno" switch for refunds, sensible defaults, and "Desfazer" after saving. On desktop it opens as a dialog.
- A **Transactions page** that shows one Period at a time with its Income, Expenses and Leftover, filters for Category and Earner, and a text search.
- The **home page** placeholder is replaced with the Expected balance, the Current Period's totals and a "+ Adicionar" button.
- The app becomes **installable** (a PWA named "Finanças" that opens on quick-add). It works online only.

Not in this change: Contributions, Withdrawals and Allowance payouts (they come with Reserves and Closing), the Plan, and offline entry.

## Capabilities

### New Capabilities

- `transactions`: Income and Expenses, what each must have, refunds, dates, editing and deleting, quick-add, and the Transactions page.
- `periods`: how a date maps to a Period, moving a Transaction to the next or previous Period, the Current Period, the range of Periods that can be browsed, and a Period's Leftover.
- `shared-account`: the Opening balance and the Expected balance, and the home page summary.
- `installable-app`: installing the app on a phone and what it opens to.

### Modified Capabilities

None. The `categories` spec already says an archived Category is not offered for new Expenses but keeps its history. This change relies on that without changing it.

## Impact

- New database tables for Transactions and the Opening balance, with RLS like the existing tables. A Postgres function computes the Period from a date.
- New routes: `/transacoes` and `/adicionar`. The home page `(app)/page.tsx` is rebuilt. A navigation entry is added.
- PWA: a web app manifest and icons. Next.js 16's built-in manifest support is used, with no new dependency unless installability turns out to need a service worker.
- Reuses the `money` and `dates` modules. `dates` gains the Period calculation.
- Follows ADR 0002 (Card bills) and ADR 0004 (refunds), and conflicts with neither.
