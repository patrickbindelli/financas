# Proposal

## Why

The app records what has happened, but the couple also plans each month: which salaries arrive and when, which bills are due, what goes into the caixinha. Without a Plan, the Leftover in the middle of a Period says nothing about the Leftover the Period will end with, and nothing shows which bills are still unpaid. The Plan is the first of three steps. Budgets come next. After that comes a "what to pay first" feature, which needs every Planned item to have a date, because income arrives throughout the month.

## What Changes

- **Planned items**: a Period's Plan is made of Planned incomes (name, amount, Earner, Expected date), Planned bills (name, amount, Category of any Kind, Due date) and Planned contributions (amount, Reserve, Expected date; at most one per Reserve per Period). Amounts are positive. An item's date follows the Transaction Period rule: in its Period, or at most one Period either side. A Period has a Plan once it has at least one item.
- **Editable window**: items in the Current Period's Plan and the next Period's Plan can be added, edited and deleted. Plans of earlier Periods are read-only. Skipping an item means deleting it.
- **Fulfilment by link**: a Planned item is pending until it is linked to exactly one Transaction, and a Transaction fulfils at most one item. The link requires the same kind and the same Period, and for a Planned contribution the same Reserve. A Planned bill can be fulfilled by an Expense in another Category, and a Planned income by an Income with another Earner. The Transaction's date and amount may differ from the plan.
  - "Registrar" on a pending item opens the Transaction form prefilled from the item. The saved Transaction is linked to it.
  - "Vincular" links a Transaction already recorded, chosen from the Period's unlinked Transactions that qualify. "Desvincular" removes the link.
  - When a linked Transaction is deleted, moved to another Period, changes kind or changes Reserve, the link is removed and the item is pending again. A linked item stays editable, except for an edit that would break the link.
- **Projected leftover**: the Leftover so far, plus pending Planned incomes, minus pending Planned bills, minus pending Planned contributions. It is shown for the Current Period and the next one only.
- **Copying from the previous Period**: "Copiar do mês anterior" is always available on an editable Plan. It opens a picker of the previous Period's items.
  - Every item is preselected when the Plan is empty, and none when it already has items.
  - Items already copied show as "Já copiado". A Planned contribution for a Reserve this Plan already has is unavailable.
  - An item whose Category or Reserve is archived must get an active one, or be discarded, before the copy is confirmed.
  - Each copied date moves to the same day of the next month, clamped so it stays in the new Period.
- **Plano page**: a Period stepper like the Transactions page. Items are grouped by kind and sorted by date, and each shows as pending or linked. A linked item shows its real amount next to the planned one. A pending item whose date has passed is marked "Atrasada" (bill) or "Não recebida" (income). A past Period's Plan shows planned against actual amounts and its Leftover.
  - Each group shows its planned total and what is still pending, and the summary spells out how the Projected leftover is reached.
  - Bills, which hold most of a month's items, get the wide column; incomes and contributions share the narrow one.
  - A pending item's row has a quick "Pagar", "Receber" or "Guardar" that records it in one step, with the amount editable. A fulfilled item's actual amount links to its Transaction.
  - States have their own colours: late in red (coral in dark mode), pending in amber, fulfilled in green. Labels are in sentence case, and dates show day and month only.
- **Início** shows the Current Period's Projected leftover once its Plan has at least one item.
- **Navigation**: "Plano" joins the navigation.
  - On phones, the bottom bar becomes Início · Transações · Adicionar · Plano · Mais. "Mais" slides up a sheet with Reservas and Categorias, and it is marked as current while one of those pages is open.
  - The desktop sidebar lists every page.
- Out of scope: Budgets (the next change), cash-flow ordering and "what to pay first" (noted for later in `.scratch/cash-windows/`), notifications, Planned withdrawals, recurring items, and copying from Periods other than the previous one.

## Capabilities

### New Capabilities
- `plan`: Planned items, their dates and the editable window, links to Transactions, the Projected leftover, copying from the previous Period, and the Plano page.

### Modified Capabilities
- `shared-account`: the home page summary shows the Projected leftover once the Current Period has a Plan.
- `transactions`: a new navigation requirement for the phone's "Mais" sheet. Reservas and Categorias move into it, and Plano joins the bar.

## Impact

- **Database**: a new `planned_items` table with its shape checks and guard trigger. `transactions` gains a unique `planned_item_id`. `transactions_guard` clears a link the Transaction no longer qualifies for. Every rule follows the "A database rule covers every write path" standard.
- **Code**: a new `src/lib/plan` module, and a date shift helper in `src/lib/dates`. A `/plano` page with item, copy and link dialogs. `TransactionForm` gets a Planned item preset. `MainNav` gets the "Mais" sheet. Início and `messages.ts` change too.
- **ADRs**: none conflict. A Card bill stays one Expense (ADR 0002) and is planned as a Planned bill. Pending amounts are positive, and linked items count through their Transactions' signed amounts (ADR 0004).
- **Docs**: `GLOSSARY.md` was updated during grilling (Planned item, Due date, Expected date, Planned bill, Budget).
