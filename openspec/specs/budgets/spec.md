# budgets Specification

## Purpose

Defines Budgets: the amount a Plan sets for day-to-day spending in one Variable Category within a Period, which Expenses spend it down, when it can change, and how it is shown and added on the Plan page.

## Requirements

### Requirement: A Budget has a Variable Category and an amount
A Budget SHALL have an active Variable Category, other than the Card bill's Category, and a positive amount. It SHALL have no name, date or Spender. A Plan SHALL have at most one Budget per Category. A Budget SHALL NOT be a Planned item: it is never pending, fulfilled or Late, and no Transaction is linked to it.

#### Scenario: Groceries
- **WHEN** a Partner adds a Budget of R$ 800,00 for "Mercado" to Março 2027
- **THEN** it is saved as Março 2027's Budget for "Mercado"

#### Scenario: Fixed Category
- **WHEN** a Partner adds a Budget for the Fixed Category "Moradia"
- **THEN** the system rejects it

#### Scenario: Card bill's Category
- **WHEN** a Partner adds a Budget for "Cartão de crédito"
- **THEN** the system rejects it

#### Scenario: Second Budget for the same Category
- **GIVEN** Março 2027's Plan has a Budget for "Mercado"
- **WHEN** a Partner adds another Budget for "Mercado" to Março 2027
- **THEN** the system rejects it

#### Scenario: Zero amount
- **WHEN** a Partner adds a Budget of R$ 0,00
- **THEN** the system rejects it

#### Scenario: Archived Category
- **GIVEN** "Feira" is an archived Category
- **WHEN** a Partner adds a Budget for "Feira"
- **THEN** the system rejects it

### Requirement: What a Budget has spent
A Budget's spent amount SHALL be the sum of the signed amounts of the Expenses in its Category that count toward its Period and fulfil no Planned bill. A refund in its Category SHALL reduce it. Expenses in other Categories, or counting toward other Periods, SHALL NOT count.

#### Scenario: Several purchases
- **GIVEN** Março 2027's Budget of R$ 800,00 for "Mercado", and Expenses in "Mercado" of R$ 200,00 and R$ 120,00 counting toward Março 2027
- **WHEN** a Partner views the Budget
- **THEN** it has spent R$ 320,00, with R$ 480,00 left

#### Scenario: A refund
- **GIVEN** Março 2027's Budget for "Mercado" has spent R$ 320,00
- **WHEN** a Partner records a refund of R$ 20,00 in "Mercado" counting toward Março 2027
- **THEN** the Budget has spent R$ 300,00

#### Scenario: Expense fulfilling a Planned bill
- **GIVEN** Março 2027's Budget for "Transporte", and the Planned bill "IPVA" in "Transporte"
- **WHEN** an Expense of R$ 1.500,00 in "Transporte" is linked to "IPVA"
- **THEN** the Budget's spent amount does not change

#### Scenario: Expense moved to the next Period
- **GIVEN** an Expense in "Mercado" dated 30/03/2027 that a Partner moved to Abril 2027
- **WHEN** a Partner views Março 2027's and Abril 2027's Budgets for "Mercado"
- **THEN** it counts only toward Abril 2027's

### Requirement: An overspent Budget
A Budget SHALL be overspent when its spent amount is greater than its amount. Overspending SHALL NOT be refused: Expenses are recorded as usual.

#### Scenario: Over the Budget
- **GIVEN** Março 2027's Budget of R$ 800,00 for "Mercado" has spent R$ 780,00
- **WHEN** a Partner records an Expense of R$ 100,00 in "Mercado" counting toward Março 2027
- **THEN** it is recorded, and the Budget is overspent by R$ 80,00

### Requirement: Only the Current and next Period's Budgets can change
Budgets SHALL be added, edited and deleted only in the Current Period's Plan and the next Period's Plan. Budgets of earlier Periods SHALL be read-only. A Budget SHALL stay in the Period it was added to. Its Category MAY change to another that could have a Budget in that Period.

#### Scenario: A past Budget
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner tries to edit, add or delete a Budget in Fevereiro 2027
- **THEN** the system rejects it

#### Scenario: Category changed
- **GIVEN** Março 2027's Plan has a Budget for "Mercado" and none for "Feira"
- **WHEN** a Partner changes the Budget's Category to "Feira"
- **THEN** it is saved, and the Budget now counts Expenses in "Feira"

### Requirement: Budgets need an Opening balance
A Budget SHALL NOT be added without an Opening balance.

#### Scenario: No Opening balance
- **GIVEN** no Opening balance has been set
- **WHEN** a Partner tries to add a Budget
- **THEN** the system rejects it

### Requirement: The Budgets group on the Plan page
The Plan page SHALL show a Period's Budgets in an "Orçamentos" group. On wide screens it SHALL sit in the wide column, under the bills. On a phone it SHALL come between the bills and the contributions. Its rows SHALL be sorted by Category name. The group's header SHALL show the planned total and what is left to spend.

#### Scenario: Two Budgets
- **GIVEN** Março 2027 has Budgets of R$ 800,00 for "Mercado", with R$ 320,00 spent, and R$ 300,00 for "Feira", with R$ 100,00 spent
- **WHEN** a Partner views Março 2027's Plan
- **THEN** "Orçamentos" lists "Feira" before "Mercado", and its header shows R$ 1.100,00 planned and R$ 680,00 left to spend

### Requirement: A Budget's row
A Budget's row SHALL show its Category chip, a progress bar of spent against planned, and "R$ <spent> de R$ <amount>" with "restam R$ <left>". An overspent Budget SHALL be marked "Estourado" with the amount over, in the colour for late items. In an editable Plan the row SHALL offer "Lançar", and "Editar" and "Excluir" behind "⋯".

#### Scenario: Halfway through
- **GIVEN** Março 2027's Budget of R$ 800,00 for "Mercado" has spent R$ 320,00
- **WHEN** a Partner views the Plan
- **THEN** its row reads "R$ 320,00 de R$ 800,00 · restam R$ 480,00"

#### Scenario: Overspent
- **GIVEN** Março 2027's Budget of R$ 800,00 for "Mercado" has spent R$ 880,00
- **WHEN** a Partner views the Plan
- **THEN** its row is marked "Estourado" with R$ 80,00 over

### Requirement: Recording an Expense from a Budget
"Lançar" SHALL open the Transaction form as an Expense in the Budget's Category, counting toward the Budget's Period, with the date defaulting to today and no amount or description. Saving SHALL record the Expense as usual: it is not linked to the Budget.

#### Scenario: A trip to the feira
- **GIVEN** the Current Period is Março 2027 and its Budget for "Feira"
- **WHEN** a Partner chooses "Lançar", types R$ 85,00 and saves
- **THEN** an Expense of R$ 85,00 in "Feira" counting toward Março 2027 is recorded, and the Budget has spent R$ 85,00 more

### Requirement: Adding a Budget in place
The Plan page's add form SHALL offer "Orçamento" as a kind, with a Category and an amount. The Category picker SHALL offer only the Categories that can have a Budget in this Period and don't have one yet. After a Budget is added, the form SHALL keep the kind and be ready for the next one.

#### Scenario: Two Budgets in a row
- **GIVEN** Abril 2027's Plan is editable
- **WHEN** a Partner adds Budgets for "Mercado" and then "Feira" from the form on the page
- **THEN** both are in the Plan, and after the first one "Mercado" is no longer offered
