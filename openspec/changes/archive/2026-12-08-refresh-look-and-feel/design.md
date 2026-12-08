# Design

## Context

- The UI is shadcn/ui (`base-nova` style, Base UI primitives, lucide icons) on Tailwind 4, with tokens in `src/app/globals.css`. Every token is neutral (chroma 0). The font variable pointed at itself, so no web font loaded. That is already fixed in the working tree (`--font-sans: var(--font-geist-sans)`) and ships with this change.
- Pages cap their width at `max-w-3xl` (home, Transactions, Categories) or `max-w-md` (quick-add, edit). The navigation is a bottom bar below `md` (768px) and a 224px sidebar from `md` up.
- `TransactionForm` (`src/app/(app)/_transactions/transaction-form.tsx`) is used full screen at `/adicionar` and in a desktop dialog opened by `AddTransactionButton`. Editing is a separate page at `/transacoes/[id]`.
- `transactions.created_by` already holds the Recorder. Totals live in the `period_totals` and `expected_balance` views (ADR 0004: every sum in one place).
- Amounts are typed as free text and parsed by `parseBRL` in `src/lib/money`.
- Playwright runs every e2e test in a `desktop` and a `mobile` project.

## Goals / Non-Goals

**Goals:**
- Pure, unit-tested logic for everything the specs make rule-like (digit entry, Spender default, day grouping, Category folding, the "Quem" filter, suggestions), with components that only wire it up.
- The database keeps enforcing data rules: Category colour and icon from the fixed sets, a Spender only on Expenses, one avatar colour per Partner.
- One amount input, one Category chip, one Partner avatar and one info popover, reused by every screen and by later changes (Reserves, the Plan).

**Non-Goals:**
- An activity history of edits and deletes.
- Bulk paste or import of many rows at once. The entry row is one row at a time.
- Choosing a font other than Geist. If Geist still looks generic once it loads, swapping to Manrope is a one-line follow-up.
- A per-Partner choice of avatar colour.

## Decisions

### "Desktop" means the `md` breakpoint
Everything the specs call "a desktop layout" (entry row, editing in place, hover actions, "Adicionar" going to the entry row) switches at `md`, the same breakpoint as the sidebar, so one layout never mixes a phone nav with desktop entry. Multi-column layouts (home's two columns, the Transactions page's side panel) start at `lg`, where there is room for them.
*Alternative:* detecting the device by pointer type. Rejected: a narrow desktop window would get the desktop entry row with no room for it.

### Tokens: an indigo `--primary`, plus semantic amount tokens
`--primary` and `--ring` become indigo (oklch) in both themes, and `--sidebar-primary` follows. New tokens `--income` (green), with `--destructive` kept for red. The Category palette is a set of named tokens (`--cat-slate`, `--cat-red`, … about ten) defined for light and dark, so chips stay readable in both. Partners' avatar colours reuse two palette entries (teal and amber), which are excluded from what the accent, green and red are.
*Alternative:* storing hex colours per Category. Rejected: one colour can't be readable on both themes, and the specs require a fixed set anyway.

### Category colour and icon are keys, checked by the database
`categories.color text not null` and `categories.icon text not null`, each with a check constraint listing the allowed keys. `src/lib/categories/appearance.ts` holds the same two lists: colour key → CSS token, icon key → lucide component. An integration test inserts every TypeScript key so the two lists can't drift. The migration sets the default Categories' values by name (and the Card bill by `is_card_bill`), and every other row to `slate` and a generic `tag` icon. The default-Categories seed migration is not edited. The new migration updates its rows.
*Alternative:* Postgres enums. Rejected: adding an icon to an enum needs `ALTER TYPE` in its own transaction, and a check constraint is just as strict.

### Spender is `transactions.spender_id`, where null on an Expense means "Casal"
`spender_id uuid null references partners`. A check constraint makes it null on every Income. On an Expense, null means the couple. The "Quem" filter for a Partner matches `earner_id = P`, `spender_id = P`, or an Expense with `spender_id is null`.
The default (Recorder for Variable Categories except the Card bill, "Casal" otherwise) is a pure function `defaultSpender(category, recorderId)` in `src/lib/transactions`, used by the forms. The database stores what it is given, because null can't mean both "not provided" and "Casal". The backfill applies the same rule in SQL to existing Expenses from `created_by` and the Category's current Kind.
*Alternative:* a `spender` enum column plus a nullable Partner. Rejected: two columns to keep consistent for a three-way choice.

### Avatar colour lives on `partners`
`partners.avatar_color text not null` with a check for the two Partner keys and a unique index, so the two Partners always differ. The migration assigns teal to the first Partner by `created_at` and amber to the second. The seed inserts them explicitly. A Partner's initial is the first letter of `display_name`.

### Amount entry is a pure state machine in `src/lib/money`
`typeDigit(centavos, digit)`, `deleteDigit(centavos)` and the existing `parseBRL` for pastes. Amounts cap at 13 digits, well beyond any household amount and inside `Number.MAX_SAFE_INTEGER`. An `AmountInput` component keeps the centavos in state, renders `formatTyped`, handles `beforeinput` for digits, deletion and paste, uses `inputMode="numeric"`, and takes a `negative` prop that shows the red "−" for "Estorno". The form still submits the amount as text so the Server Action's existing validation is unchanged.
*Alternative:* a masked-input library. Rejected: it's a few lines of logic, and a library makes the paste rule harder to control.

### Spending by Category is a SQL view, folded to "Outras" in TypeScript
A `category_spending(period, category_id, amount)` view (`security_invoker`), next to `period_totals`, keeps the sum in SQL as ADR 0004 asks. The ordering, the "zero or negative last, no bar" rule, the proportional bar width and folding everything after the fifth into "Outras" are a pure function `rankSpending(rows, limit)`. One `SpendingByCategory` component renders it on home (folded) and on the Transactions page (top five, with "ver todas" revealing the rest).

### The timeline groups in TypeScript
`listPeriod` already returns a Period's rows. A pure `groupByDay(transactions)` returns days newest first with each day's Expenses total (refunds subtracted, Incomes excluded). This is display-only, like the existing client-side filtering, and doesn't add a second total to the database. The timeline is a list with a vertical rule, a node per day and the Earner or Spender avatar on each Transaction. Amounts follow the colour rules through one `SignedAmount` component.

### Description suggestions come from a view loaded with the form
A `description_suggestions(description, category_id)` view returns each distinct description of an Expense with the Category of its most recent use, ordered by most recent use. The form loads it once and matches it in the browser with the same accent-folding as search (`matchesSearch`'s `fold`). A suggestion whose Category is archived fills only the description. The volume is a few hundred rows at most.
*Alternative:* a server request per keystroke. Rejected: slower on a phone, for no gain at this size.

### The desktop entry row and in-place editing reuse the Server Actions
`TransactionRow` is one client component with two modes: display, and edit (amount, date, description, Category or Earner, Spender, Period move in a "⋯" menu). The entry row is the same component in edit mode with no Transaction. Each edit-mode row is its own `<form>`, so Enter submits natively and Escape resets. It calls the existing create and update Server Actions, so validation and messages are unchanged. Errors show on the cell. The Category cell and the description cell use shadcn's Base UI Combobox (added to `src/components/ui`). After a save, the entry row resets with the date and kind kept, and focuses the amount.
On phones the rows stay links to `/transacoes/[id]`, which keeps the full-screen edit page and its delete action.
"Adicionar" in the sidebar is a link to `/transacoes?novo=1`. The page focuses the entry row when it sees the parameter and then removes it. The phone's bottom bar keeps linking to `/adicionar`. `AddTransactionButton`'s dialog is removed.

### Quick-add keeps date and kind
`TransactionForm` resets only amount, description, Category and Spender after a save. No second "Salvar e lançar outra" button: the form already stays open for the next entry, so keeping the date gives the same result without a second primary button, as the interface rules require.

### The info popover
Add shadcn's Popover. An `InfoPopover` (an ⓘ icon button with an accessible label) holds the Expected balance hint, the Opening balance line and its edit dialog trigger.

### Interface rules in `CODING_STANDARDS.md`
A new "Interface" section: one primary action per screen, use the desktop width (no narrow centred columns), actions next to their item, rarer actions behind "⋯", explanations behind ⓘ or in empty states, show whose Transaction it is, amount colour rules, one accent colour, Categories as chips. `/code-review`'s Standards axis then checks every later change against them.

## Test seams

Drive these with `/tdd`. Everything else is UI and wiring, covered by updating the existing e2e tests.

- `src/lib/money`: `typeDigit` and `deleteDigit` (the localization scenarios: `8`,`0`,`0`; delete; non-digits; the cap).
- `src/lib/transactions`: `defaultSpender` (Variable, Fixed, Card bill), `groupByDay` (day Expenses total with a refund and an Income), `matchesPartner` (the "Quem" scenario with "Casal"), suggestion matching (folded, archived Category).
- `src/lib/transactions`: `rankSpending` (ordering, negative last, folding into "Outras").
- Integration (database): the Spender check constraint and backfill, the colour and icon checks against the TypeScript lists, the avatar colour uniqueness, the `category_spending` and `description_suggestions` views.

## Risks / Trade-offs

- [Existing e2e tests type amounts like `45,90`, open the desktop dialog and look for the home button] → Update them in this change: a shared helper types an amount as digits, and desktop tests use the entry row.
- [Null meaning "Casal" is implicit] → It's documented on the column, enforced by the check constraint for Income, and read through one `spenderOf` helper, so nothing interprets null by hand.
- [The colour and icon key lists exist in SQL and TypeScript] → The integration test inserts every TypeScript key, and a key missing from SQL fails it.
- [Typing in a controlled amount field on Android can misbehave with `beforeinput`] → The mobile Playwright project exercises it, and the field falls back to reading digits from the input value on `input`.
- [The description view grows with every distinct description] → At a couple's volume it stays at hundreds of rows. A limit can be added later without changing the behaviour.
- [Last-write-wins also applies to editing in place] → Accepted, as for the edit page.

## Migration Plan

One new migration: `categories.color` and `categories.icon` (with values for existing rows, then `not null`), `partners.avatar_color` (assigned, then `not null` and unique), `transactions.spender_id` with its backfill and check, and the two new views. `supabase/seed.sql` sets the Partners' avatar colours. Rolling back drops the columns and views. No other data depends on them.
