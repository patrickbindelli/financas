# Spec Delta

## ADDED Requirements

### Requirement: One accent colour
Primary actions, the current navigation item and keyboard focus SHALL use a single indigo accent colour, in both light and dark themes. Other interface elements SHALL use neutral colours, apart from Category colours, Partner avatars and amount colours.

#### Scenario: Primary action
- **WHEN** a Partner views a form's save button or the "Adicionar" action
- **THEN** it is shown in the accent colour

#### Scenario: Current page
- **WHEN** a Partner is on the Transactions page
- **THEN** "Transações" is marked in the navigation with the accent colour

### Requirement: Amount colours carry meaning
A listed Income SHALL be shown in green with a "+". A listed Expense SHALL be shown in the normal text colour. A listed refund SHALL be shown in green with a "+". Red SHALL be used for an amount only when it is a Shortfall or a negative Expected balance.

#### Scenario: Income and Expense side by side
- **WHEN** a Partner views a day with an Income of R$ 8.000,00 and an Expense of R$ 45,90
- **THEN** the Income reads + R$ 8.000,00 in green and the Expense reads R$ 45,90 in the normal text colour

#### Scenario: Shortfall
- **GIVEN** a Period whose Leftover is -R$ 150,00
- **WHEN** a Partner views its totals
- **THEN** the Leftover is shown in red

### Requirement: Refund entry is shown as it is typed
Where an Expense amount is entered, turning "Estorno" on SHALL show the amount in red with a "−" before it for as long as "Estorno" is on.

#### Scenario: Turning Estorno on
- **GIVEN** a Partner has typed R$ 52,00 for an Expense
- **WHEN** they turn "Estorno" on
- **THEN** the field shows − R$ 52,00 in red

#### Scenario: Turning Estorno off
- **GIVEN** "Estorno" is on and the field shows − R$ 52,00 in red
- **WHEN** the Partner turns "Estorno" off
- **THEN** the field shows R$ 52,00 in the normal colour

### Requirement: Each Partner has an avatar colour
Each Partner SHALL have an avatar, showing their initial in a colour of their own that is assigned automatically, is the same on every device, and differs from the other Partner's, the accent, green and red. The couple ("Casal") SHALL be shown as both Partners' avatars overlapping.

#### Scenario: Both phones agree
- **WHEN** Ana and Bruno each view an Expense whose Spender is Ana
- **THEN** both see Ana's avatar in the same colour

#### Scenario: Couple
- **WHEN** a Partner views an Expense whose Spender is "Casal"
- **THEN** it shows Ana's and Bruno's avatars overlapping
