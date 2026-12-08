# Spec Delta

## MODIFIED Requirements

### Requirement: The Expected balance
The Expected balance SHALL be the Opening balance plus every Income, minus every Expense counting refunds as negative Expenses, minus every Contribution, plus every Withdrawal, across all Periods. Reserves' Starting balances and Balance adjustments SHALL NOT change it. It SHALL reflect each saved, edited or deleted Transaction immediately.

#### Scenario: Calculating it
- **GIVEN** an Opening balance of R$ 1.000,00, Incomes of R$ 8.000,00 and Expenses of R$ 6.500,00
- **WHEN** a Partner views the Expected balance
- **THEN** it reads R$ 2.500,00

#### Scenario: Transaction in a future Period
- **GIVEN** a salary dated today was moved to the next Period
- **WHEN** a Partner views the Expected balance
- **THEN** the salary is included, because the money is already in the account

#### Scenario: Contributions and Withdrawals
- **GIVEN** an Opening balance of R$ 1.000,00, Incomes of R$ 8.000,00, Expenses of R$ 6.500,00, a Contribution of R$ 2.000,00 and a Withdrawal of R$ 500,00
- **WHEN** a Partner views the Expected balance
- **THEN** it reads R$ 1.000,00

#### Scenario: Below zero
- **GIVEN** an Expected balance of R$ 300,00
- **WHEN** a Partner records a Contribution of R$ 500,00
- **THEN** it is saved, and the Expected balance reads -R$ 200,00

### Requirement: Home page summary
The home page SHALL show the Expected balance, the Current Period's totals, the Current Period's spending by Category limited to the five largest Categories plus the rest combined as "Outras", the Reserves card once a Reserve exists, and the Current Period's latest Transactions with a link to the Transactions page. It SHALL NOT have its own button for adding a Transaction; the navigation's "Adicionar" serves that purpose.

#### Scenario: Opening the app in a browser
- **WHEN** a signed-in Partner opens the home page
- **THEN** it shows the Expected balance, the Current Period's totals, its spending by Category and its latest Transactions, and no add button outside the navigation

#### Scenario: More than five Categories
- **GIVEN** the Current Period has Expenses in seven Categories
- **WHEN** a Partner opens the home page
- **THEN** the five largest are listed by name, and the other two are combined into one "Outras" line

#### Scenario: With a Reserve
- **GIVEN** "Caixinha" is an active Reserve
- **WHEN** a Partner opens the home page
- **THEN** it also shows the Reserves card
