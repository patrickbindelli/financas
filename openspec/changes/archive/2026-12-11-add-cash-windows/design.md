# Design

## Context

Everything a Cash window needs already exists:
- `listPlan(db, period)` returns each Planned item with its date, amount, kind and link.
- `getExpectedBalance(db)` gives the starting money.
- `today()` and the Period helpers in `src/lib/dates` give the dates.
- `itemState` already decides what is Late, using "date before today".

This change adds no table, trigger or migration. It is a read-only calculation plus two views. As with the Plan, the rules that are easy to get wrong live in a pure function, and the pages never add amounts themselves.

See proposal.md for the motivation and `specs/cash-windows/spec.md` for the behaviour.

## Goals / Non-Goals

**Goals:**
- One pure function builds the windows, Free cash, the short windows and the postponement hints, so the home card and the "Por salário" view can't disagree.
- Recording from a window goes through the existing quick recording, so its rules and messages stay the same.

**Non-Goals:**
- Storing windows, or changing any Planned item on the app's own initiative.
- Business-day logic.
- UI tests (CLAUDE.md › Testing).

## Decisions

### A sibling module, `src/lib/cash-windows`
The function is `cashWindows({ today, expectedBalance, items, lastDay })`, where `items` is a list of `Pick<PlannedItem, "id" | "kind" | "amount" | "date" | "link">`. It returns:

```ts
{
  windows: {
    start: CalendarDate;
    end: CalendarDate;
    incomes: Item[];
    outflows: Item[];
    opening: Centavos;
    closing: Centavos;
    free: Centavos;
    missing: Centavos; // 0 unless short
  }[];
  uncounted: Item[]; // Late incomes
  postpone: Map<string, CalendarDate>; // contribution id → suggested date
}
```

It is generic over the item type, so callers get their `PlanEntry` objects back and can render them as they are.

*Alternative:* add it to `src/lib/plan/plan.ts`. Rejected: that file is already about 970 lines of reading, writing and copying. Windows only need the item shape, and a module of their own keeps a small interface with all the logic behind it.

### The algorithm
1. **Drop** fulfilled items. Each pending income dated before `today` goes to `uncounted`.
2. **Paydays** are the distinct dates of the remaining incomes, today or later. Window boundaries are `today`, then each payday after today. Each window ends the day before the next one starts. The last window ends on `lastDay`.
3. **Assign** each pending bill and contribution to the window containing its date. A date before `today` goes to the first window, and a date after `lastDay` to the last one. Incomes dated today go to the first window.
4. **Money:** `opening₀ = expectedBalance + incomes₀`, `openingₖ = closingₖ₋₁ + incomesₖ`, and `closingₖ = openingₖ − outflowsₖ`.
5. **Free cash**, a suffix minimum computed backwards: `freeₖ = max(0, min(closingₖ … closingₙ))`. A window is short when `closingₖ < 0`, and then `missingₖ = −closingₖ`.
6. **Postponement hints:** for each pending contribution in window `c`, find the first short window `s ≥ c`. If `s` is not the last window, suggest `start of s+1`. Otherwise give no hint.

   Choosing the *first* short window keeps the hint to one date per contribution. If the next window is short too, then once the Partner has moved the contribution, the recomputed windows give a new hint. The spec's "Caixinha before the rent" scenario pins down the main case.

All amounts are integer Centavos, as everywhere else.

### What the callers pass in
- **`items`:** `listPlan(db, current)` plus `listPlan(db, next)`. Earlier Periods are never loaded, so their pending items never appear.
- **`lastDay`:** the last day of the next Period when it has a Plan (Planned items or Budgets), and otherwise the Current Period's last day. `src/lib/dates` exports `lastDayOf`, which is private today.
- **Nothing to show:** when neither Plan has a pending item, there's nothing to show. The caller checks this before rendering, so the function needs no special case for it. The home page's existing `OpeningBalanceSetup` early return already covers the missing Opening balance. On the Plan page, the view sits after its own Opening balance check.

### Home page card
`CashWindowCard` goes in the left column of `src/app/(app)/page.tsx`, after `PeriodSummary`:
- **Title:** "Pagar até dd/mm", using the first window's `end` and `formatDayMonth`.
- **Rows:** the first window's outflows, each with the item name, a "Atrasada" badge where it applies, the amount, and `QuickRecord`. An item whose Category or Reserve is archived gets `RegisterButton` instead, as on the Plan row.
- **Free cash:** "Livre até dd/mm".
- **Warning:** for the first later short window, "Faltam R$ X a partir de dd/mm", in the `late` token.
- **Link:** "Ver por salário" goes to `/plano?visao=salario`.

The home page now loads `listPlan(db, next)` and `listBudgets(db, next)` as well, which only matter for `lastDay`. That's two more small queries.

### "Por salário" on `/plano`
- **Choosing the view:** a `visao` search param (`salario`, or absent for the grouping by kind), offered as two links styled as a segmented control next to the Period stepper, and only when `period === current`. If `?visao=salario` comes with any other Period, it's ignored.
- **Layout:** the view replaces the grouped sections, and keeps the summary and the add card. Uncounted incomes come first, in a muted note. Each window is then a card:
  - **Header:** "12/03 – 19/03", with the payday's incomes as "+ Salário Bruno R$ 4.000,00".
  - **Rows:** compact rows for the outflows, reusing `StateBadge`, `QuickRecord`/`RegisterButton` and the "Adiar para dd/mm" hint. The hint is text only. The row's `ItemMenu` → Editar is how a Partner acts on it.
  - **Footer:** the Free cash, or "Faltam R$ X" when the window is short.
- **Phones:** the windows stack in one column.
- **After recording:** `recordPlannedItemAction` calls `refresh()`, which re-renders whichever page it was called from. So the home card and the view both update after "Pagar" with no change to the action.

### Test seams
TDD these with `/tdd`, and only these:
1. **`cashWindows`** (`src/lib/cash-windows/cash-windows.test.ts`), covering every scenario in `specs/cash-windows/spec.md` that is about numbers or placement:
   - two paydays ahead, two incomes on the same day, a salary expected today, no next Plan,
   - rent after payday, a Late bill, an item already paid, an item dated after `lastDay`,
   - a Late income not counted,
   - money carried to payday, protecting the rent, a later window short,
   - rent bigger than the money,
   - Caixinha before the rent, short in the last window.

There are no integration tests: nothing in the database changes, and the loaders are existing functions.

## Risks / Trade-offs

- **[Risk] The Expected balance is wrong** because a Transaction was never recorded, so every window is off by that amount. → This is the same dependence the Expected balance already has. Its hint asks the Partners to compare it with the bank.
- **[Trade-off] Spending between now and payday isn't predicted.** Free cash is what's left for that spending, by decision. With nothing held back, the couple have to read "Livre até" as their budget until payday.
- **[Trade-off] Paying a next-Period bill from the home card** records a Transaction dated today in the next Period. That is the existing quick-recording behaviour ("Another date" in the Plan spec), and it is what the couple want when they pay early.
- **[Risk] A Late income that does arrive late,** recorded on another date, simply stops being uncounted: its Transaction is now in the Expected balance. → No special case needed.

## Migration Plan

None. This change adds no schema change and no data change. Rolling it back means redeploying the previous build.
