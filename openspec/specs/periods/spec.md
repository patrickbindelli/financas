# periods Specification

## Purpose

Defines Periods, the monthly spans of money that Transactions count toward: how a date maps to a Period, how a Transaction can be moved to the Period next to it, which Period is current, and a Period's Leftover.

## Requirements

### Requirement: A Period runs from the last day of the previous month
A Period SHALL be named after the month it funds. It SHALL start on the last day of the previous calendar month and end the day before the last day of its own month.

#### Scenario: Last day of a month
- **WHEN** the date 31/01/2027 is mapped to a Period
- **THEN** it falls in the Fevereiro 2027 Period

#### Scenario: Day before the last day
- **WHEN** the date 30/01/2027 is mapped to a Period
- **THEN** it falls in the Janeiro 2027 Period

#### Scenario: Short month
- **WHEN** the dates 27/02/2027 and 28/02/2027 are mapped to Periods
- **THEN** 27/02/2027 falls in Fevereiro 2027 and 28/02/2027 falls in Março 2027

#### Scenario: Year boundary
- **WHEN** the date 31/12/2026 is mapped to a Period
- **THEN** it falls in the Janeiro 2027 Period

### Requirement: A Transaction's Period follows its date unless moved
A Transaction SHALL count toward the Period its date falls in, unless a Partner moves it to the Period just before or just after that one. It SHALL NOT be moved further than one Period away from its date, nor to a Period before the Opening balance's Period.

#### Scenario: Default Period
- **WHEN** a Partner records an Income dated 15/03/2027 without choosing a Period
- **THEN** it counts toward Março 2027

#### Scenario: Salary paid a day early
- **WHEN** a Partner records a salary dated 30/01/2027 and moves it to the next Period
- **THEN** it counts toward Fevereiro 2027

#### Scenario: Moving too far
- **WHEN** a Partner tries to place a Transaction dated 15/03/2027 in Maio 2027
- **THEN** the system rejects it

#### Scenario: Changing the date
- **GIVEN** a Transaction dated 15/03/2027 counts toward Março 2027
- **WHEN** a Partner changes its date to 15/04/2027 without choosing a Period
- **THEN** it counts toward Abril 2027

#### Scenario: Changing the date and keeping the Period
- **GIVEN** a Transaction dated 15/03/2027 counts toward Março 2027
- **WHEN** a Partner changes its date to 10/04/2027 and chooses Março 2027
- **THEN** it still counts toward Março 2027

#### Scenario: Moving before the Opening balance
- **GIVEN** the Opening balance is dated 10/01/2027
- **WHEN** a Partner records a Transaction dated 10/01/2027 and moves it to Dezembro 2026
- **THEN** the system rejects it, because the Opening balance already counts everything before it

### Requirement: The Current Period is the one today falls in
The Current Period SHALL be the Period that today's date, in São Paulo time, falls in.

#### Scenario: Last day of the month
- **GIVEN** today is 31/01/2027 in São Paulo
- **WHEN** the app shows the Current Period
- **THEN** it is Fevereiro 2027

### Requirement: Browsable Periods
Partners SHALL be able to browse Periods from the Period of the Opening balance date up to the Period after the Current Period, and no further in either direction.

#### Scenario: Earliest Period
- **GIVEN** the Opening balance is dated 10/01/2027
- **WHEN** a Partner is looking at Janeiro 2027
- **THEN** there is no way to go to an earlier Period

#### Scenario: Latest Period
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner is looking at Abril 2027
- **THEN** there is no way to go to a later Period

### Requirement: A Period's Leftover
A Period's Leftover SHALL be the sum of its Incomes, minus the sum of its Expenses counting refunds as negative Expenses, minus its Contributions, plus its Withdrawals. Balance adjustments SHALL NOT change it.

#### Scenario: Leftover with a refund
- **GIVEN** a Period with an Income of R$ 10.000,00, Expenses of R$ 3.000,00 and R$ 500,00, and a refund of R$ 200,00
- **WHEN** a Partner views the Period
- **THEN** Income reads R$ 10.000,00, Expenses read R$ 3.300,00 and Leftover reads R$ 6.700,00

#### Scenario: Shortfall
- **GIVEN** a Period whose Expenses exceed its Incomes by R$ 150,00
- **WHEN** a Partner views the Period
- **THEN** Leftover reads -R$ 150,00

#### Scenario: Leftover with Contributions and a Withdrawal
- **GIVEN** a Period with an Income of R$ 10.000,00, Expenses of R$ 6.000,00, a Contribution of R$ 1.500,00 and a Withdrawal of R$ 300,00
- **WHEN** a Partner views the Period
- **THEN** Leftover reads R$ 2.800,00

#### Scenario: A Withdrawal covering a Shortfall
- **GIVEN** a Period whose Expenses exceed its Incomes by R$ 400,00
- **WHEN** a Partner records a Withdrawal of R$ 400,00 in that Period
- **THEN** Leftover reads R$ 0,00

### Requirement: A Period's spending by Category
A Period's spending in a Category SHALL be the sum of that Period's Expenses in it, counting refunds as negative Expenses. Spending by Category SHALL list each Category with Expenses in the Period, largest spending first, with its chip, its amount and a bar proportional to the largest amount. A Category whose spending is zero or negative SHALL be listed last, with no bar. Contributions and Withdrawals SHALL NOT appear in it.

#### Scenario: Ordering
- **GIVEN** a Period with R$ 900,00 in "Mercado", R$ 2.450,00 in "Cartão de crédito" and R$ 120,00 in "Farmácia"
- **WHEN** a Partner views its spending by Category
- **THEN** it lists "Cartão de crédito", "Mercado", "Farmácia" in that order, with "Cartão de crédito" having the full-length bar

#### Scenario: Refund larger than the spending
- **GIVEN** a Period whose only "Lazer" Expense is a refund of R$ 200,00
- **WHEN** a Partner views its spending by Category
- **THEN** "Lazer" is listed last at -R$ 200,00 with no bar

#### Scenario: Category with no Expenses
- **GIVEN** a Period with no "Educação" Expenses
- **WHEN** a Partner views its spending by Category
- **THEN** "Educação" is not listed

#### Scenario: Contributions are not spending
- **GIVEN** a Period with R$ 900,00 in "Mercado" and a Contribution of R$ 2.000,00 to "Caixinha"
- **WHEN** a Partner views its spending by Category
- **THEN** only "Mercado" is listed, with the full-length bar

### Requirement: Spending by Category on the Transactions page
The Transactions page SHALL show the Period's spending by Category with its totals, showing the five largest Categories and revealing the rest on request. Filtering the list SHALL NOT change it.

#### Scenario: More than five Categories
- **GIVEN** a Period with Expenses in eight Categories
- **WHEN** a Partner views it on the Transactions page and asks to see all Categories
- **THEN** the five largest are shown first, and all eight are shown after asking

### Requirement: A Period's totals show net Contributions
Wherever a Period's Income, Expenses and Leftover are shown, the Period's net Contributions (its Contributions minus its Withdrawals) SHALL be shown as "Reservas" between Expenses and Leftover when they are not zero, and SHALL NOT be shown when they are zero.

#### Scenario: Period with a Contribution
- **GIVEN** a Period with an Income of R$ 10.000,00, Expenses of R$ 6.000,00 and a Contribution of R$ 1.000,00
- **WHEN** a Partner views its totals
- **THEN** they read Receitas R$ 10.000,00, Despesas R$ 6.000,00, Reservas R$ 1.000,00 and Sobra R$ 3.000,00

#### Scenario: Contribution and Withdrawal cancel out
- **GIVEN** a Period with a Withdrawal of R$ 500,00 from "Caixinha" and a Contribution of R$ 500,00 to "Investimentos"
- **WHEN** a Partner views its totals
- **THEN** no "Reservas" line is shown
