# A refund is a negative Expense, not an Income

When money for something bought comes back (an estorno), it is recorded as an Expense with a negative amount, in the Category of the original purchase. That way the refund cancels the spending where it happened: the Category's total and the Period's Leftover come out as if the money had never been spent, and Income stays only money the couple earned. Expenses are the only Transactions whose amount can be negative. Income amounts are always positive.

## Considered options

- **Record refunds as Income.** Rejected: Income would include money that was never earned, the Category would keep showing the full spending, and the Earner attribution would make no sense.
- **A separate Refund concept that points back to an Expense.** Rejected: refunds rarely match an Expense recorded in the app one to one (a card purchase, for example, is part of a lump-sum Card bill, per ADR 0002), and it would add another concept to the domain for no difference in the totals.

## Consequences

- Every sum over Expenses (Category totals, Leftover, Expected balance, later the Budgets and charts) must add the signed amounts, never their absolute values.
- A Category's total for a Period can be negative if a refund lands in a different Period from the purchase. That is allowed.
