# Proposal

## Why

Income arrives in pieces through the month: one Partner is paid every two weeks, the other around the 5th business day. Meanwhile most Planned bills have fixed Due dates. If the couple pays each bill as soon as there's money, they can end up without enough to cover rent due just after the next payday. Today the Plan page lists what's pending, but it doesn't say which bills need paying now and which can wait for the next salary, or how much can be spent before then. This is the third of the three steps the `add-plan` proposal set out. The first two, the Plan and Budgets, are built.

## What Changes

- **Cash windows.** The pending Planned items of the Current and next Period's Plans are split into Cash windows, each running from one payday up to the day before the next. A payday is the Expected date of a pending Planned income. The first window starts today with the Expected balance. Each later window starts with what the previous one left plus its Planned incomes. The dates come straight from the Plan: there's no business-day logic and no recurring items.
- **What falls in each window.** Each pending Planned bill falls in the window that contains its Due date, and each pending Planned contribution in the window of its Expected date. Late bills, and contributions whose date has passed, fall in today's window. A Late Planned income (past its Expected date and not recorded) opens no window and adds no money. It is listed as not counted.
- **Free cash.** Each window shows what can be spent in it without leaving any later window short ("Livre até dd/mm"). If a window ends negative even when nothing else is spent, it is short and shows how much is missing ("Faltam R$ X"). If a pending Planned contribution falls in that window or an earlier one, the app suggests postponing it to the payday after the short window. That's a hint only: nothing changes unless a Partner edits the item. Nothing ever suggests paying a bill early or late. No money is held back for day-to-day spending: the couple decide that themselves.
- **Home page.** A new card shows today's window: the bills and contributions to pay before the next payday, each with the quick "Pagar"/"Guardar" button, and the Free cash until that payday. It also warns when a later window is short.
- **Plan page.** The Current Period's Plan gains a "Por salário" view next to the existing grouping by kind. It lists every Cash window up to the end of the next Period, with its payday, Planned incomes, items, Free cash and any shortfall. The quick-record buttons work there too.

Out of scope: business-day and holiday calendars, recurring Planned items, holding back Budgets for day-to-day spending, automatically moving items between windows, and bill trends (`.scratch/bill-trends/`).

## Capabilities

### New Capabilities
- `cash-windows`: what a Cash window is, which pending items fall in it, Free cash and short windows, the postponement hint, and where the windows are shown.

### Modified Capabilities
None. The home page card and the Plan page's "Por salário" view are specified in `cash-windows` ("Today's window on the home page", "The "Por salário" view"). Adding them to `shared-account`'s "Home page summary" or `plan`'s "The Plan page" would push those requirements past the length limit, and their existing text stays as it is.

## Impact

- **`src/lib/plan`** (or a sibling module `src/lib/cash-windows`): a pure function that builds the windows, Free cash, short windows and postponement hints from the Expected balance, today's date and the pending items of two Plans. No new tables and no migrations.
- **Home page** (`src/app/(app)/page.tsx`): the new card, loading the next Period's Plan as well.
- **`/plano`**: the "Por salário" view, chosen by a search param and offered only on the Current Period. It reuses `QuickRecord` and `RegisterButton`.
- **Glossary:** **Cash window** and **Free cash** were added during grilling.
- **ADRs:** none affected.
