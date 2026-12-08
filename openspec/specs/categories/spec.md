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
