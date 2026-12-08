# Design

## Context

The foundation set the patterns this change follows:
- Server Components read data with the Partner's session. Server Actions validate input with zod in a `src/lib/<area>` module that takes the Supabase client as a parameter and returns `{ ok, error }`.
- RLS in every table goes through `public.is_partner()`.
- Money is held as integer centavos (`src/lib/money`) and dates as `aaaa-mm-dd` strings with `today()` in São Paulo time (`src/lib/dates`).
- The shell (`(app)/layout.tsx`, `MainNav`) has a sidebar on desktop and a bottom bar on phones.
- Integration tests run against the local Supabase, and Playwright tests run against `next dev`.

See proposal.md for the scope and the specs for the behaviour.

## Goals / Non-Goals

**Goals:**
- One place that defines how a date maps to a Period, used the same way by the database, the server and the forms.
- The database enforces the rules (a Category on Expenses, an Earner on Incomes, signs, dates, Period distance), so a bug in a form can't store invalid Transactions.
- Every total (Category spending, Leftover, Expected balance) sums the signed amounts in one place.

**Non-Goals:**
- Contributions, Withdrawals and Allowance payouts. The table is shaped so they can be added later as new Transaction kinds.
- Live updates between the two Partners' screens. A page shows fresh data when it loads.
- A service worker or offline cache.

## Decisions

### One `transactions` table with a `kind` column
`transactions(id, kind transaction_kind ('income'|'expense'), amount bigint, date date, period date, description text null, category_id uuid null → categories, earner_id uuid null → partners, created_by uuid → partners, created_at, updated_at)`.

Check constraints tie the shape to the kind:
- An Income has an `earner_id`, no `category_id` and `amount > 0`.
- An Expense has a `category_id`, no `earner_id` and `amount <> 0`.

`created_by` is filled in from `auth.uid()`. It is recorded but not shown anywhere.
*Alternative:* separate `incomes` and `expenses` tables. Rejected: every total and the Transactions list would need a union, and Reserves will add more kinds that belong in the same ledger.

### A Period is stored as the first day of the month it's named after
`period` is a `date` such as `2027-02-01` for Fevereiro 2027. A SQL function `public.period_of(date)` adds one day to the date and takes the first day of the resulting month. A date that is the last day of its month therefore rolls into the next month's Period, which is exactly the glossary's rule. `src/lib/dates` gets the same function in TypeScript (`periodOf`, `shiftPeriod`, `formatPeriod` → "Fevereiro 2027"), with unit tests covering the spec's scenarios.

A `before insert or update` trigger does three things:
- It sets `period := period_of(date)` when none is given.
- On an update, it recomputes the Period when the date changed and the Period didn't. This covers the spec's "Changing the date" scenario.
- It rejects any Period more than one month away from `period_of(date)`.

*Alternative:* derive the Period only, with a separate "moved" flag. Rejected: queries by Period would always need the derivation, and an index on `period` is the obvious way to read a Period.

### More rules enforced by the database trigger
The trigger also rejects:
- a date after `today()` in São Paulo (`(now() at time zone 'America/Sao_Paulo')::date`),
- a date before the Opening balance date, or any Transaction at all while no Opening balance exists,
- an Expense whose `category_id` points to an archived Category, on insert, or on an update that changes `category_id`.

Each rule raises a named exception (for example `transaction_future_date`), which the `src/lib/transactions` module turns into pt-BR messages in `messages.ts`. zod checks the same rules first, so the form can show the error next to the right field.

### Opening balance is a single-row table
`opening_balance(id boolean primary key default true check (id), amount bigint, date date, updated_at)`. The `true` key makes a second row impossible. A trigger rejects a date later than today or later than the earliest Transaction. The RLS policies follow the categories pattern: Partners can select, insert and update, and nobody can delete.

The Opening balance form takes the amount as typed with `parseBRL` (which only reads unsigned amounts), plus a "Saldo negativo" switch, the same way "Estorno" works.

### Totals in SQL views
- `period_totals(period, income, expenses, leftover)` sums the signed amounts per Period.
- `expected_balance(amount)` is the Opening balance plus the sum of Income minus the sum of Expenses.

Both are `security_invoker` views, so RLS applies. Every sum lives in one place, as ADR 0004 requires. The Transactions page loads a Period's rows and filters them in the browser (spec: no paging, a few dozen rows). The totals come from the view, so filtering doesn't change them.

### Quick-add is one form component shown in two places
`TransactionForm` is a client component used:
- on the `/adicionar` page, full screen, which the PWA opens and the phone's "+ Adicionar" leads to,
- inside a `Dialog` that "+ Adicionar" opens on desktop,
- on the edit screen `/transacoes/[id]`, which adds "Excluir" with a confirmation dialog.

The amount input uses `inputMode="decimal"` and gets focus when the form opens. Categories come pre-sorted by how many Expenses each has, most first, then by name.

"Desfazer" in the save toast (sonner, already installed) calls the delete action on the id that was just returned.
*Alternative:* intercepting routes (`@modal/(.)adicionar`) to show `/adicionar` as a modal on desktop. Rejected as more routing machinery than one dialog needs.

### Text search ignores case and accents
The search on the Transactions page compares descriptions after lowercasing them and stripping accents (`normalize('NFD')` without combining marks). In Portuguese, "farmacia" has to find "Farmácia".

### Period navigation through the URL
`/transacoes?periodo=2027-02` selects the Period. The page limits it to the browsable range (from the Opening balance's Period to the Period after the Current one) and turns the arrows off at both ends. Filters live in the URL too (`categoria`, `ganhador`, `busca`), so reloading and the back button keep them.

### PWA with Next's metadata manifest
`src/app/manifest.ts` returns the manifest:
- `name` and `short_name` "Finanças",
- `display: "standalone"`,
- `start_url: "/adicionar"`,
- theme and background colours from the theme,
- 192 and 512 px icons plus a maskable one, as PNG files in `public/`.

`apple-touch-icon` and `appleWebApp` metadata cover iOS. Chrome no longer needs a service worker to offer installation, so none is added. The proxy already redirects a signed-out visitor to `/entrar?next=/adicionar`, which covers the "Launching while signed out" scenario.

A failed save caused by a network error keeps the form's values and shows `messages.offline`.

## Risks / Trade-offs

- [The Period function is written twice, in SQL and in TypeScript] → The same table of dates feeds both a Vitest unit test and an integration test that calls `period_of` through the database, so the two can't drift apart unnoticed.
- [The "no future date" check uses the database's clock in São Paulo time, while the form uses the device's] → Both compute São Paulo time. Around midnight the server decides, and the form's error message is the same.
- [Last write wins: one Partner can silently overwrite the other's edit] → Accepted (Q20). It's rare with two people, and the cost is one re-edit.
- [iOS gives no install prompt] → The Partners know to use "Adicionar à Tela de Início". The spec's scenario covers only the result.
- [Category "most used" order needs a count over all Expenses] → It's cheap at this volume. The count comes from a grouped query when the form loads.

## Migration Plan

New migrations only, with no changes to existing tables. In production, the first Partner to open the app after deploying sets the Opening balance. Rolling back means dropping the new tables and views. No existing data depends on them.
