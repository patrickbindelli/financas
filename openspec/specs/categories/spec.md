# categories Specification

## Purpose

Defines the Categories every Expense belongs to and their Kind (Fixed or Variable), so spending can later be grouped and compared, including the Category that holds Card bills.

## Requirements

### Requirement: Every Category has a name and a Kind
A Category SHALL have a name and a Kind, which is either Fixed or Variable. Among active Categories, names SHALL be unique, ignoring case and surrounding spaces.

#### Scenario: Creating a Category
- **WHEN** a Partner creates a Category named "Pets" with Kind Variable
- **THEN** it appears in the Category list as a Variable Category

#### Scenario: Duplicate name
- **GIVEN** an active Category named "Mercado" exists
- **WHEN** a Partner creates or renames a Category to " mercado "
- **THEN** the system rejects it with a message that the name is already in use

#### Scenario: Missing name
- **WHEN** a Partner tries to save a Category with an empty name
- **THEN** the system rejects it

### Requirement: Default Categories
On first setup the system SHALL provide these Categories. Fixed: Moradia, Contas da casa, Saúde, Educação, Assinaturas, Seguros, Impostos e taxas. Variable: Cartão de crédito, Mercado, Alimentação fora, Transporte, Farmácia, Lazer, Casa e manutenção, Outros.

#### Scenario: Fresh install
- **WHEN** a Partner opens the Category list for the first time
- **THEN** it shows the fifteen default Categories, each with its listed Kind

### Requirement: Partners manage Categories
A Partner SHALL be able to rename a Category and change its Kind. Because Kind belongs to the Category, a change of Kind SHALL apply to every Expense in that Category, including past ones.

#### Scenario: Renaming
- **WHEN** a Partner renames "Lazer" to "Lazer e viagens"
- **THEN** the Category shows its new name everywhere it appears

#### Scenario: Changing Kind
- **WHEN** a Partner changes "Assinaturas" from Fixed to Variable
- **THEN** "Assinaturas" is listed as Variable, and every Expense in it counts as Variable from then on

### Requirement: Categories are archived, not deleted
A Partner SHALL be able to archive a Category and restore it. An archived Category SHALL NOT be offered for new Expenses but SHALL keep its history. Categories SHALL NOT be permanently deleted.

#### Scenario: Archiving
- **WHEN** a Partner archives "Educação"
- **THEN** it no longer appears among the active Categories, and it is listed among the archived ones

#### Scenario: Restoring
- **GIVEN** "Educação" is archived and no active Category is named "Educação"
- **WHEN** a Partner restores it
- **THEN** it is active again with its previous Kind

#### Scenario: Restoring into a name clash
- **GIVEN** "Educação" is archived and a new active Category named "Educação" exists
- **WHEN** a Partner tries to restore the archived one
- **THEN** the system rejects it and asks for the active one to be renamed first

### Requirement: The Card bill Category is protected
The "Cartão de crédito" Category SHALL always exist, always be Variable, and never be archived, because Card bills are recorded under it. A Partner MAY rename it.

#### Scenario: Attempting to archive it
- **WHEN** a Partner tries to archive "Cartão de crédito"
- **THEN** the archive action is unavailable for that Category

#### Scenario: Attempting to change its Kind
- **WHEN** a Partner edits "Cartão de crédito"
- **THEN** its Kind cannot be changed from Variable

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

### Requirement: A budgeted Category stays Variable and active
While the Current Period or the next Period has a Budget for a Category, changing that Category to Fixed, or archiving it, SHALL be refused with a message asking to delete those Budgets first. Budgets of earlier Periods SHALL NOT prevent either change.

#### Scenario: Changing Kind
- **GIVEN** the Current Period is Março 2027 and it has a Budget for "Feira"
- **WHEN** a Partner changes "Feira" to Fixed
- **THEN** the system rejects it and asks for the Budget to be deleted first

#### Scenario: Archiving
- **GIVEN** the Current Period is Março 2027 and Abril 2027 has a Budget for "Feira"
- **WHEN** a Partner archives "Feira"
- **THEN** the system rejects it and asks for the Budget to be deleted first

#### Scenario: Only past Budgets
- **GIVEN** the Current Period is Março 2027 and only Fevereiro 2027 has a Budget for "Feira"
- **WHEN** a Partner archives "Feira"
- **THEN** it is archived, and Fevereiro 2027's Budget still shows it
