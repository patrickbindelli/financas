# How has the same bill moved across months?

Status: needs-triage

Recorded while grilling Budgets on 2026-12-10. Only a note: nothing here is built yet.

## The problem

The Budgets change shows each fulfilled Planned item's Difference (paid against planned) for one Period. The couple also wants to see a trend: the power bill came in above plan three months running, so it's time to cut back. One Period's Difference can't show that.

## Open questions (for `/grill-with-docs`)

- What makes two Planned bills "the same bill" across Periods: the copy chain (`copied_from`), the name, or the Category?
- Where is it shown: on the Plan row, on a Category page, or in charts?
- How many months back?
