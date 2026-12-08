# Spec Delta

## ADDED Requirements

### Requirement: Every Category has a colour and an icon
A Category SHALL have a colour from a fixed palette and an icon from a fixed icon set. A Partner SHALL choose both when creating a Category and MAY change them when editing it. Wherever a Category is shown next to a Transaction, in a picker or in a list, it SHALL appear as a chip with its colour, icon and name.

#### Scenario: Creating a Category
- **WHEN** a Partner creates "Pets" with Kind Variable, an orange colour and a paw icon
- **THEN** "Pets" appears everywhere as an orange chip with a paw icon

#### Scenario: Changing the colour
- **WHEN** a Partner changes "Lazer" to a purple colour
- **THEN** every "Lazer" chip, including those of past Expenses, is purple

#### Scenario: Only the fixed set is offered
- **WHEN** a Partner picks a colour or an icon for a Category
- **THEN** only the palette's colours and the icon set's icons are offered

### Requirement: Colours and icons for the default and existing Categories
Each default Category SHALL come with its own colour and an icon that fits its name. Categories that existed before colours and icons SHALL get the ones their default namesake has, or a neutral colour and a generic icon when they have no default namesake.

#### Scenario: Fresh install
- **WHEN** a Partner opens the Category list for the first time
- **THEN** each of the fifteen default Categories shows a colour and an icon, such as a credit card icon for "Cartão de crédito"

#### Scenario: Category created before colours
- **GIVEN** a Partner created "Pets" before Categories had colours and icons
- **WHEN** a Partner views the Category list afterwards
- **THEN** "Pets" shows the neutral colour and the generic icon, which a Partner can change
