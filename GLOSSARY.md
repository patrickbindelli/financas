# Financas

A shared personal-finance ledger for a couple who pool all income in one account, set money aside in Reserves, and split what's left as personal Allowances.

## People

**Partner**:
One of the two people who share the finances and use the app, with equal rights to everything in it.
_Avoid_: User, member, account, admin

**Recorder**:
The Partner who recorded a Transaction in the app. Not necessarily its Earner.
_Avoid_: Author, owner, creator

## Money movements

**Transaction**:
A single money movement in or out of the shared account that has already happened, recorded individually, with its date, amount in BRL, description, and the Period it counts toward: an Income, an Expense, a Contribution or a Withdrawal. The Period follows from the date unless a Partner moves it to the next or previous Period, as with a salary paid a day early.
_Avoid_: Entry, record, lançamento

**Income**:
A Transaction bringing money into the shared pool, attributed to an Earner.
_Avoid_: Revenue, receita, salary (a salary is one kind of Income)

**Earner**:
The partner whose work produced an Income.
_Avoid_: Owner, user

**Expense**:
A Transaction paying money out of the shared pool for something consumed. Moving money into a Reserve is not an Expense. A refund is a negative Expense in the original Category, not an Income.
_Avoid_: Cost, spending, despesa, gasto

**Spender**:
Whom an Expense is attributed to: one Partner, or both as a couple for shared costs such as rent or a Card bill. It changes no total.
_Avoid_: Buyer, payer, owner

**Card bill**:
The total of a credit card's monthly statement, recorded as one Expense in the Period it is paid, under a Variable Category of its own. Individual card purchases are not recorded.
_Avoid_: Fatura, statement, card purchase

## Classification

**Category**:
A named bucket every Expense belongs to, such as Housing or Groceries. Incomes have no Category.
_Avoid_: Tag, label, type

**Kind**:
Whether a Category is Fixed (recurring bills of predictable amount) or Variable (day-to-day spending).
_Avoid_: Type, nature

## Reserves

**Reserve**:
A named pot of money set aside from the shared pool, with its own balance: the caixinha, the emergency reserve, investments. Its balance is its Starting balance plus Contributions, minus Withdrawals, plus Balance adjustments, and never below zero. A Reserve no longer used is archived once empty, never deleted.
_Avoid_: Bucket, savings, account, caixinha (that's one Reserve, not the concept)

**Starting balance**:
What a Reserve already held before the app tracked it, counted as held since the Opening balance date. It never passed through the shared account in the app's time, so it is not a Contribution.
_Avoid_: Opening balance (that's the shared account's), initial deposit

**Contribution**:
A Transaction moving money from the shared pool into a Reserve. It is not an Expense, and it belongs to the couple: it has no Earner or Spender. Moving money between two Reserves is a Withdrawal plus a Contribution.
_Avoid_: Deposit, saving, aporte

**Withdrawal**:
A Transaction moving money from a Reserve back into the shared pool. It is not an Income.
_Avoid_: Redemption, resgate

**Balance adjustment**:
A dated correction to a Reserve's balance for yields or losses, so it matches the real balance a Partner sees at the bank. It is not a Transaction: it has no Period and touches neither the shared account nor the Leftover.
_Avoid_: Yield entry, rendimento

## The shared account

**Opening balance**:
What the shared account held on the date the couple started using the app. Transactions before that date are already part of it and are not recorded.

**Expected balance**:
What the shared account should hold now, according to the Opening balance and every Transaction since. It is compared with the bank to catch missing Transactions.
_Avoid_: Current balance, saldo

## Periods and planning

**Period**:
The span of time that one month's money covers, named after the month it funds. It starts on the last day of the previous calendar month, so the salary paid at the end of January opens the February Period.
_Avoid_: Month, cycle, competência

**Current Period**:
The Period that today's date falls in.

**Closing**:
Ending a Period by recording its Allowance payouts, after which its Transactions no longer change. A Transaction discovered late counts toward the open Period instead.
_Avoid_: Locking, fechamento

**Plan**:
What the couple expects for one Period: Planned incomes, Planned bills, Budgets, and Planned contributions.
_Avoid_: Forecast, orçamento

**Planned item**:
A Planned income, Planned bill or Planned contribution. It is pending until the one Transaction that fulfils it is recorded or linked.
_Avoid_: Plan entry, line

**Planned income**:
An Income expected in a Period, such as a salary, that becomes a Transaction once received.

**Planned bill**:
A specific Expense expected in a Period, such as rent or a Card bill, in any Category, that becomes a Transaction once paid.
_Avoid_: Scheduled payment, conta a pagar

**Late**:
A pending Planned bill past its Due date ("Atrasada"), or a pending Planned income past its Expected date ("Não recebida"). A Planned contribution is never late.
_Avoid_: Overdue, vencida

**Due date**:
The date by which a Planned bill should be paid.
_Avoid_: Deadline, vencimento

**Expected date**:
The date a Planned income is expected to arrive, or a Planned contribution to be made.
_Avoid_: Forecast date, payday

**Budget**:
The amount planned for one Variable Category within a Period, to be spent down by many Expenses: those in that Category and Period that fulfil no Planned bill. A Category has at most one Budget per Period; to track two kinds of spending apart, give each its own Category. A Budget is not a Planned item: it is never pending, fulfilled or Late. The Card bill's Category has no Budget: a Card bill is a Planned bill. So is any bill paid once, even when its amount is only an estimate.
_Avoid_: Limit, cap, envelope

**Planned contribution**:
The amount a Plan intends to move into a given Reserve during a Period.

**Cash window**:
The days from one pending Planned income's Expected date up to the day before the next one's, across Period boundaries if needed. The first window starts today, with the Expected balance. Each later window starts with what the previous one left plus its Planned income. Windows reach no further than the end of the next Period.
_Avoid_: Pay cycle, interval, janela

**Free cash**:
What can be spent in a Cash window without leaving any later window short. It is never below zero. A window is short when the pending Planned bills and Planned contributions in it and before it would leave it negative even if nothing else were spent.
_Avoid_: Leftover (that's the Period's), sobra, saldo, available balance

**Difference**:
How far reality moved from the Plan, signed by its effect on the Leftover: for a fulfilled Planned item, between its Transaction and the planned amount; for a Budget once its Period is over, between what was spent and the Budget. A Planned bill paid R$ 32 above plan has a Difference of −R$ 32. Pending items have none.
_Avoid_: Variance, deviation, savings, economia

## The leftover

**Leftover**:
A Period's Income minus its Expenses minus its net Contributions (Contributions less Withdrawals).
_Avoid_: Balance, surplus, sobra, profit

**Projected leftover**:
The Leftover a Period would end with if the rest of its Plan happens as expected.

**Shortfall**:
A negative Leftover.
_Avoid_: Deficit, overdraft

**Allowance**:
One partner's half of a Period's Leftover, theirs to spend outside the app.
_Avoid_: Mesada, pocket money, personal budget

**Allowance payout**:
The Transaction moving one partner's Allowance out of the shared account at the end of a Period.
