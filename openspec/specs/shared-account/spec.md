# shared-account Specification

## Purpose

Tracks what the shared account should hold, from the Opening balance and every Transaction since, so the Partners can compare it with the bank and catch Transactions they forgot to record.

## Requirements

### Requirement: One Opening balance
The system SHALL hold at most one Opening balance, made of an amount and a date. Either Partner SHALL be able to set it and change it later. The amount MAY be zero or negative. The date SHALL NOT be later than today or later than the earliest Transaction.

#### Scenario: Setting it
- **WHEN** a Partner sets the Opening balance to R$ 4.500,00 on 01/02/2027
- **THEN** the Expected balance is calculated from that amount and date

#### Scenario: Moving the date past a Transaction
- **GIVEN** a Transaction dated 05/02/2027
- **WHEN** a Partner tries to change the Opening balance date to 06/02/2027
- **THEN** the system rejects it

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

### Requirement: No Opening balance yet
Until an Opening balance is set, the app SHALL ask for one in place of the Expected balance, and SHALL NOT accept Transactions.

#### Scenario: First use
- **GIVEN** no Opening balance has been set
- **WHEN** a Partner opens the home page or quick-add
- **THEN** the app asks for the Opening balance amount and date before anything else

### Requirement: Home page summary
The home page SHALL show the Expected balance, the Current Period's totals, the Current Period's Projected leftover once it has a Plan, the Current Period's spending by Category limited to the five largest Categories plus the rest combined as "Outras", the Reserves card once a Reserve exists, and the Current Period's latest Transactions with a link to the Transactions page. It SHALL NOT have its own button for adding a Transaction; the navigation's "Adicionar" serves that purpose.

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

#### Scenario: With a Plan
- **GIVEN** the Current Period's Plan has at least one Planned item
- **WHEN** a Partner opens the home page
- **THEN** it also shows the Current Period's Projected leftover, with a link to the Plan page

#### Scenario: Without a Plan
- **GIVEN** the Current Period has no Planned items
- **WHEN** a Partner opens the home page
- **THEN** no Projected leftover is shown

### Requirement: The Expected balance hint is shown on request
The hint to compare the Expected balance with the bank, and the Opening balance it counts from, SHALL be shown from an information control next to the Expected balance, not as permanent text.

#### Scenario: Reading the hint
- **WHEN** a Partner opens the information control next to the Expected balance
- **THEN** it explains to compare it with the bank, shows the Opening balance amount and date, and offers to change the Opening balance
