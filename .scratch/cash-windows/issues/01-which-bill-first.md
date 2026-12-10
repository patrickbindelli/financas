# Which bill should be paid first?

Status: needs-triage

Recorded while refining the Plano screen in `add-plan` (see its design.md › Plano refinements). Only a note: nothing here is built yet. It's the third step after the Plan and Budgets.

## The problem

Income arrives in pieces through the month, but most Planned bills have fixed Due dates. Paying a bill as soon as there's money can leave too little for day-to-day spending until the next salary. The couple wants the app to say which pending bill to pay now, and which can wait for the next payday without being late.

## What the couple's month looks like

- One Partner is paid every two weeks, so their Planned incomes arrive twice a Period.
- The other is paid on the 5th business day of the month, which moves with weekends and holidays.
- The squeeze is day-to-day cash: Variable spending (groceries, transport) keeps happening between paydays, so the account can't go to zero right after a bill is paid.

## What already exists to build on

- Every Planned item has a date: a Due date for a bill, an Expected date for an income or contribution. The `add-plan` proposal required this for this feature.
- Pending and late states per item (`itemState` in `src/lib/plan`), and the Projected leftover.
- The Expected balance (what the shared account should hold today).

## Open questions (for `/grill-with-docs`)

- What is a "cash window"? Probably the span between two Expected dates of income, with the bills due in it and the money available at its start. Name it in GLOSSARY.md once settled.
- How much should stay free for day-to-day spending in each window: a fixed amount, or the Budgets of Variable Categories (once Budgets exist), spread over the window's days?
- "5th business day": does the app work it out (weekends plus a holiday list), or does a Partner set each month's Expected date by hand, as today?
- Two-week pay: are those two Planned incomes per Period, copied each month as now, or does this need recurring items (out of scope in `add-plan`)?
- What does the screen say: an order to pay in, a per-window list, or a warning on a bill that would leave a window short?
