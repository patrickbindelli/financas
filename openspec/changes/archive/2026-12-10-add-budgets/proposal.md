# Proposal

## Why

The Plan covers what arrives and goes out once (salaries, bills, Contributions), but most of a month's money goes on day-to-day spending: groceries, the feira, transport. Without Budgets, the Projected leftover assumes none of that spending is still to come, so it reads too high all month. Nothing shows how much is left to spend in a Category either. Budgets are the second of three steps the `add-plan` proposal set out. The third, "what to pay first", needs them.

The couple also wants to see how reality compared with the Plan: the power bill came in R$ 32 above the estimate, or the feira left R$ 50 unspent. The data is already there (planned amount against the linked Transaction), but the Plan page doesn't show the gap.

## What Changes

- **Budgets.** A Plan can hold at most one Budget per Variable Category, apart from "Cartão de crédito". A Budget has a positive amount and nothing else: no name, no date, no Spender. It is spent down by the Expenses in its Category that count toward its Period and fulfil no Planned bill, using their signed amounts, so a refund gives money back to the Budget. A Budget is not a Planned item: it is never pending, fulfilled or Late.
- **Same rules as Planned items.** Budgets change only in the Current and next Period. "Copiar do mês anterior" copies them too. A Budget whose Category already has one in this Plan can't be copied. A Budget whose Category is archived needs another Category, or it is discarded.
- **Projected leftover.** The Projected leftover subtracts each Budget's unspent remainder, never below zero. The Plan page's sum gains an "A gastar" term.
- **Plano page.** A new "Orçamentos" group goes in the wide column, under the bills. Each row shows the Category chip, a progress bar, "R$ 320 de R$ 800 · restam R$ 480" or "Estourado", and a "Lançar" button that opens an Expense form for that Category and Period. The add form gains an "Orçamento" kind, with a Category and an amount.
- **Difference.** Every fulfilled Planned item shows its Difference against the Plan, in banking-app style: the sign is the effect on the Leftover, + in green and − in red, and a Planned contribution's Difference has no colour. A Budget shows its Difference once its Period is over. Each group's header sums the Differences of its fulfilled items. A past Period's Plan lists the items that never happened separately. In the copy picker, a fulfilled item shows what was paid next to the planned amount. The copy keeps the planned amount.
- **Categories.** A Category can't become Fixed or be archived while the Current or next Period has a Budget in it.

Out of scope: Budgets on the home page and in the Transaction form, a Budget spread over cash windows (`.scratch/cash-windows/`), and how the same bill moves across months (`.scratch/bill-trends/`).

## Capabilities

### New Capabilities
- `budgets`: what a Budget is, which Expenses spend it, when it can change, and how it appears and is added on the Plan page.

### Modified Capabilities
- `plan`: a Plan includes Budgets. The Projected leftover and its parts on the page subtract unspent Budgets. Copying covers Budgets and shows the actual amounts. Fulfilled items and group headers show their Difference. A past Period's comparison uses the Difference.
- `categories`: changing a Category to Fixed, or archiving it, is refused while the Current or next Period has a Budget in it.

## Impact

- **Database:** a new `budgets` table with a guard trigger. `categories_guard` gains the Budget rule. One generated migration and one custom migration.
- **`src/lib/plan`:** Budgets read and written, the "spent" total, the Projected leftover and summary with Budgets, the Difference, and copying Budgets. **`src/lib/categories`:** a new refusal message.
- **`/plano`:** the Orçamentos section, the add form's new kind, the summary term, the Difference on rows and headers, and the copy dialog.
- **Transaction form:** a preset for "Lançar" (Expense, Category, Period), through the existing URL presets.
- **ADRs:** consistent with ADR 0004 (refunds are negative Expenses, summed signed) and ADR 0002 (the Card bill is a Planned bill, so its Category has no Budget).
