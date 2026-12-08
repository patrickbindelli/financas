# Proposal

## Why

The app works, but it looks like an untouched template: every token is grey, Categories have no colour or icon, every screen is the same narrow stack of Cards, and fixed help text takes up the best space. Recording a week of missed Transactions on desktop means opening the same dialog ten times, and nothing shows who an Expense belongs to. Before Reserves and the Plan add more screens and more data entry, the app needs a look and an interaction model those changes can build on: fast day-to-day use for two people living together, without the look of a generic template.

## What Changes

- **Look**: one indigo accent colour for primary actions, the active navigation item and focus; everything else stays neutral. Amounts are coloured by meaning: Income green with "+", Expenses in the normal text colour, saved refunds green as money back, and red only for a Shortfall or a negative Expected balance.
- **Categories get a colour and an icon**, picked from a fixed palette and a fixed icon set when creating or editing a Category. The default Categories are seeded with theirs, and existing Categories get them by migration. Categories show as coloured chips wherever they appear.
- **Spender**: every Expense is attributed to one Partner or to the couple ("Casal"). It defaults to the Recorder for Variable Categories, and to "Casal" for Fixed Categories and the Card bill. It changes no total. Existing Expenses are backfilled by the same rule.
- **Each Partner has a fixed avatar colour**, assigned automatically. Transactions show the Earner's or Spender's avatar; the Recorder ("Lançado por …") appears in the Transaction's details.
- **The Transactions page becomes a vertical timeline** by date, with day subtotals and the Period's spending by Category. The filter "Quem recebeu" becomes "Quem", matching the Earner or the Spender.
- **Desktop adds and edits Transactions in place**: an entry row at the top of the timeline, driven from the keyboard, where Enter saves and starts the next row with the date and kind carried over. Clicking a row edits it in place. **BREAKING** (interface): the desktop quick-add dialog and the separate edit page on desktop are removed.
- **Phone quick-add keeps the date and kind after a save**, so a run of catch-up entries doesn't reset each time.
- **The description suggests a Category**: typing a description offers past descriptions, and choosing one fills in its last Category.
- **Bank-style amount entry**: typed digits fill from the right (typing `800` gives R$ 8,00). Pasting a formatted amount still parses it. The "Estorno" button turns the amount red with a "−" while it is being entered. **BREAKING** (interface): typing `12.5` or `45,90` no longer means those amounts; the keys are digits only.
- **Home**: the large "+ Adicionar" button is removed (the navigation already has one). On desktop the home page uses two columns: the Expected balance and the Current Period's summary, and the Current Period's latest Transactions. The help text under the Expected balance moves behind an ⓘ. The summary shows spending by Category: the top five plus "Outras".
- **Screens use the desktop width** instead of narrow centred columns, keep actions next to their row, and put rarer actions in a "⋯" menu.
- **An Interface section in `CODING_STANDARDS.md`** records these rules so `/code-review` holds later changes to them.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `transactions`: Spender on Expenses; the timeline listing with avatars and day subtotals; the "Quem" filter; in-place entry and editing on desktop; quick-add keeping date and kind; Category suggested from the description; refunds shown as money back; how "Adicionar" is reached on desktop.
- `categories`: every Category has a colour and an icon from fixed sets, with defaults for the default Categories.
- `localization`: amount entry changes from free-text parsing to bank-style digit entry, with pasting still parsed.
- `periods`: a Period's spending by Category.
- `shared-account`: the home page summary loses its "+ Adicionar" button and fixed help text, and gains spending by Category and the latest Transactions.
- `appearance`: the accent colour and the meaning of amount colours.

## Impact

- **Database**: new migration adding `color` and `icon` to `categories` (with values for existing rows), a `spender` on `transactions` (a Partner or the couple) with a backfill, and an avatar colour on `partners`. A view or query for spending by Category per Period, and one for past descriptions with their last Category.
- **Code**: `src/app/globals.css` tokens; `src/lib/money` gains digit-entry logic; `src/lib/transactions` and `src/lib/categories` gain the new fields; new shared components (amount input, Category chip, Partner avatar, timeline, entry row, info popover); home, Transactions, Categories, quick-add and edit pages are recomposed; the desktop quick-add dialog goes.
- **Tests**: existing e2e tests that type amounts like `45,90`, open the desktop dialog or look for the home page button need updating.
- **ADRs**: consistent with ADR 0002 (a Card bill's Spender defaults to "Casal") and ADR 0004 (refunds stay negative Expenses in storage and totals; only how a refund row is shown changes).
- **Docs**: `CODING_STANDARDS.md` gains an Interface section. `GLOSSARY.md` already has Recorder and Spender.
