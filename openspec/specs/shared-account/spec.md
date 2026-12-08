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
The Expected balance SHALL be the Opening balance plus every Income minus every Expense, counting refunds as negative Expenses, across all Periods. It SHALL reflect each saved, edited or deleted Transaction immediately.

#### Scenario: Calculating it
- **GIVEN** an Opening balance of R$ 1.000,00, Incomes of R$ 8.000,00 and Expenses of R$ 6.500,00
- **WHEN** a Partner views the Expected balance
- **THEN** it reads R$ 2.500,00

#### Scenario: Transaction in a future Period
- **GIVEN** a salary dated today was moved to the next Period
- **WHEN** a Partner views the Expected balance
- **THEN** the salary is included, because the money is already in the account

### Requirement: No Opening balance yet
Until an Opening balance is set, the app SHALL ask for one in place of the Expected balance, and SHALL NOT accept Transactions.

#### Scenario: First use
- **GIVEN** no Opening balance has been set
- **WHEN** a Partner opens the home page or quick-add
- **THEN** the app asks for the Opening balance amount and date before anything else

### Requirement: Home page summary
The home page SHALL show the Expected balance with a hint to compare it with the bank, the Current Period's Income, Expenses and Leftover, and a "+ Adicionar" button that opens quick-add.

#### Scenario: Opening the app in a browser
- **WHEN** a signed-in Partner opens the home page
- **THEN** it shows the Expected balance, the Current Period's totals and "+ Adicionar"
