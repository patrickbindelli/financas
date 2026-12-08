# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
