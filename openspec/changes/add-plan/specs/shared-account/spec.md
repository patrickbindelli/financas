# Spec Delta

## MODIFIED Requirements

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
