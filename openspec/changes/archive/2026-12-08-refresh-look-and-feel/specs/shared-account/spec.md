# Spec Delta

## MODIFIED Requirements

### Requirement: Home page summary
The home page SHALL show the Expected balance, the Current Period's Income, Expenses and Leftover, the Current Period's spending by Category limited to the five largest Categories plus the rest combined as "Outras", and the Current Period's latest Transactions with a link to the Transactions page. It SHALL NOT have its own button for adding a Transaction; the navigation's "Adicionar" serves that purpose.

#### Scenario: Opening the app in a browser
- **WHEN** a signed-in Partner opens the home page
- **THEN** it shows the Expected balance, the Current Period's totals, its spending by Category and its latest Transactions, and no add button outside the navigation

#### Scenario: More than five Categories
- **GIVEN** the Current Period has Expenses in seven Categories
- **WHEN** a Partner opens the home page
- **THEN** the five largest are listed by name, and the other two are combined into one "Outras" line

## ADDED Requirements

### Requirement: The Expected balance hint is shown on request
The hint to compare the Expected balance with the bank, and the Opening balance it counts from, SHALL be shown from an information control next to the Expected balance, not as permanent text.

#### Scenario: Reading the hint
- **WHEN** a Partner opens the information control next to the Expected balance
- **THEN** it explains to compare it with the bank, shows the Opening balance amount and date, and offers to change the Opening balance
