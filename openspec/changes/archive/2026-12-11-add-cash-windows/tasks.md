# Tasks

Only the test seam in design.md › Test seams is driven with `/tdd`, and nothing else gets new tests.

## 1. Domain logic

- [x] 1.1 Export `lastDayOf` from `src/lib/dates/dates.ts`. Verify with `pnpm typecheck` and `pnpm test:unit src/lib/dates`
- [x] 1.2 With `/tdd`, write `src/lib/cash-windows/cash-windows.test.ts` one slice at a time, and grow `cashWindows` in `src/lib/cash-windows/cash-windows.ts` (design.md › A sibling module, The algorithm) as each test goes red. The slices, in order:
  - windows and their dates: two paydays ahead, two incomes on the same day, a salary expected today, no next Plan;
  - placement: rent after payday, a Late bill, an item already paid, an item dated after `lastDay`;
  - a Late income not counted;
  - money: money carried to payday;
  - Free cash: protecting the rent, a later window short;
  - a short window: rent bigger than the money;
  - hints: Caixinha before the rent, short in the last window.

  Verify with `pnpm test:unit src/lib/cash-windows`

## 2. Views

- [x] 2.1 Add `CashWindowCard` to the home page (design.md › Home page card): load the next Period's Plan and Budgets for `lastDay`, show the card only when a pending item exists, list the first window's outflows with `QuickRecord`/`RegisterButton`, show "Livre até", warn about the first later short window, and link to `/plano?visao=salario`. Verify with `pnpm typecheck` and a hand check of "Two bills before payday", "Nothing due before payday", "Trouble ahead" and "Everything paid".
- [x] 2.2 Add the "Por salário" view to `/plano` (design.md › "Por salário" on `/plano`): the `visao` param, the toggle offered only on the Current Period, the uncounted note, and a card per window with its incomes, its outflows (state badge, quick recording, "Adiar para dd/mm"), and its Free cash or "Faltam". Verify with `pnpm typecheck` and a hand check of "Opening the view", "Paying from a window", "The next Period's page" and "Caixinha before the rent", on a phone and on desktop.

## 3. Wrap-up

- [x] 3.1 Run the full suite once: `sg docker -c "docker compose run --rm test"`. If `tests/e2e/home.spec.ts` breaks because the home page gained the card, update that test. Verify that the suite passes.

## Workflow follow-up

- `/code-review` against the branch point, then `/openspec-archive-change add-cash-windows`, then `/retro`.
