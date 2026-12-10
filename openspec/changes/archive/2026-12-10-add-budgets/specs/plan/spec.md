# Spec Delta

## MODIFIED Requirements

### Requirement: A Plan is made of Planned items
A Period's Plan SHALL be the Planned incomes, Planned bills, Planned contributions and Budgets in that Period. A Period SHALL have a Plan once it has at least one Planned item or Budget; there SHALL be no separate step to create one. Either Partner SHALL be able to add, edit and delete Planned items, within the limits below.

#### Scenario: First item
- **GIVEN** Março 2027 has no Planned items
- **WHEN** a Partner adds a Planned bill "Aluguel" to Março 2027
- **THEN** Março 2027 has a Plan with that one item

#### Scenario: Last item deleted
- **GIVEN** Março 2027's Plan has only the Planned bill "Aluguel"
- **WHEN** a Partner deletes it
- **THEN** Março 2027 has no Plan

#### Scenario: Only a Budget
- **GIVEN** Março 2027 has no Planned items or Budgets
- **WHEN** a Partner adds a Budget for "Mercado" to Março 2027
- **THEN** Março 2027 has a Plan with that one Budget

### Requirement: The Projected leftover
A Period's Projected leftover SHALL be its Leftover, plus its pending Planned incomes, minus its pending Planned bills and Planned contributions, minus what each Budget has left: its amount less what it has spent, never below zero. Fulfilled items SHALL count only through their Transactions, which are already in the Leftover. Transactions not linked to any item SHALL count through the Leftover as usual.

#### Scenario: Middle of the month
- **GIVEN** a Period with a Leftover of R$ 9.000,00, the Planned bill "Cartão" of R$ 2.500,00 pending and a Planned contribution to "Caixinha" of R$ 1.000,00 pending
- **WHEN** a Partner views its Projected leftover
- **THEN** it reads R$ 5.500,00

#### Scenario: Salary still to come
- **GIVEN** a Period with a Leftover of -R$ 2.000,00 and a pending Planned income of R$ 6.000,00
- **WHEN** a Partner views its Projected leftover
- **THEN** it reads R$ 4.000,00

#### Scenario: Fulfilled for a different amount
- **GIVEN** a Period whose only Transactions are an Income of R$ 6.000,00 and the Expense of R$ 2.100,00 fulfilling the Planned bill "Aluguel" of R$ 2.000,00
- **WHEN** a Partner views its Projected leftover
- **THEN** it reads R$ 3.900,00

#### Scenario: Budget partly spent
- **GIVEN** a Period with a Leftover of R$ 5.000,00 and a Budget of R$ 800,00 for "Mercado" that has spent R$ 320,00
- **WHEN** a Partner views its Projected leftover
- **THEN** it reads R$ 4.520,00

#### Scenario: Budget overspent
- **GIVEN** a Period with a Leftover of R$ 5.000,00 and a Budget of R$ 800,00 for "Mercado" that has spent R$ 880,00
- **WHEN** a Partner views its Projected leftover
- **THEN** it reads R$ 5.000,00

### Requirement: The Plan page shows its totals
Each group SHALL show its planned total and the part still pending, or for Budgets the part left to spend. For the Current and next Period, the page SHALL show how the Projected leftover is reached: the Leftover so far, plus the incomes still to come, minus the bills still to pay, minus the contributions still to make, minus what the Budgets have left to spend ("A gastar").

#### Scenario: Group totals
- **GIVEN** Março 2027 plans bills of R$ 2.000,00 and R$ 500,00, and the first is fulfilled
- **WHEN** a Partner views the Plan
- **THEN** the bills group shows R$ 2.500,00 planned and R$ 500,00 still to pay

#### Scenario: How the Projected leftover is reached
- **GIVEN** a Period with a Leftover of R$ 9.000,00, R$ 2.500,00 in pending bills, R$ 1.000,00 in pending contributions and R$ 480,00 left in its Budgets
- **WHEN** a Partner views its Plan
- **THEN** it shows R$ 9.000,00 so far, R$ 0,00 to come, R$ 2.500,00 to pay, R$ 1.000,00 to set aside, R$ 480,00 to spend, and R$ 5.020,00 projected

### Requirement: The Plan page
The navigation SHALL include a "Plano" page showing one Period's Plan, opening on the Current Period, with the same browsable Periods as the Transactions page. It SHALL group items as incomes, bills, Budgets and contributions, each Planned item group sorted by date, and show each Planned item as pending or fulfilled. A fulfilled item SHALL show its Transaction's amount next to the planned one. Dates SHALL be shown as day and month, since the page already names the Period.

#### Scenario: Opening the page
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner opens "Plano"
- **THEN** it shows Março 2027's Plan and its Projected leftover

#### Scenario: Fulfilled item
- **GIVEN** the Planned bill "Aluguel" of R$ 2.000,00 is fulfilled by an Expense of R$ 2.100,00
- **WHEN** a Partner views the Plan
- **THEN** "Aluguel" shows R$ 2.000,00 planned and R$ 2.100,00 paid

#### Scenario: No Plan yet
- **GIVEN** Abril 2027 has no Planned items or Budgets
- **WHEN** a Partner views Abril 2027 on the Plan page
- **THEN** it explains what a Plan is and offers to add an item or copy from Março 2027

### Requirement: Copying items from the previous Period
An editable Plan SHALL always offer "Copiar do mês anterior" when the previous Period has Planned items or Budgets. It SHALL list them for the Partner to choose: all chosen when the Plan is empty, none when it already has items. Copies SHALL keep the name, planned amount and Earner, Category or Reserve, and Planned item copies SHALL be pending. A fulfilled item SHALL be listed with its Transaction's amount beside the planned one, and a Budget with what it spent.

#### Scenario: Start of the month
- **GIVEN** Abril 2027 has no Planned items and Março 2027 has seven
- **WHEN** a Partner chooses "Copiar do mês anterior" in Abril 2027 and confirms
- **THEN** Abril 2027's Plan has copies of all seven, pending

#### Scenario: A forgotten item
- **GIVEN** Abril 2027's Plan already has six copies of Março 2027's items, and "Internet" was not copied
- **WHEN** a Partner chooses "Copiar do mês anterior" in Abril 2027
- **THEN** no item is chosen in advance, and the Partner can choose "Internet" and copy it

#### Scenario: Budgets copied
- **GIVEN** Abril 2027 has no Plan, and Março 2027 has a Budget of R$ 800,00 for "Mercado"
- **WHEN** a Partner chooses "Copiar do mês anterior" in Abril 2027 and confirms
- **THEN** Abril 2027 has a Budget of R$ 800,00 for "Mercado"

#### Scenario: Power bill above the estimate
- **GIVEN** Março 2027's Planned bill "Luz" of R$ 180,00 is fulfilled by an Expense of R$ 212,00
- **WHEN** a Partner opens "Copiar do mês anterior" in Abril 2027
- **THEN** "Luz" is listed with R$ 180,00 planned and R$ 212,00 paid, and its copy is R$ 180,00

### Requirement: Items already copied, or whose Reserve is planned, are unavailable
An item already copied into this Plan SHALL be listed as "Já copiado" and SHALL NOT be chosen, until its copy is deleted. A Planned contribution whose Reserve already has one in this Plan SHALL be listed as unavailable, with the reason. So SHALL a Budget whose Category already has one in this Plan.

#### Scenario: Copied before
- **GIVEN** "Aluguel" was copied from Março 2027 into Abril 2027
- **WHEN** a Partner opens "Copiar do mês anterior" in Abril 2027
- **THEN** "Aluguel" is listed as "Já copiado" and cannot be chosen

#### Scenario: Copy deleted
- **GIVEN** "Aluguel" was copied into Abril 2027 and the copy was deleted
- **WHEN** a Partner opens "Copiar do mês anterior" in Abril 2027
- **THEN** "Aluguel" can be chosen again

#### Scenario: Reserve already planned
- **GIVEN** Abril 2027's Plan already has a Planned contribution to "Caixinha"
- **WHEN** a Partner opens "Copiar do mês anterior" in Abril 2027
- **THEN** Março 2027's Planned contribution to "Caixinha" is listed as unavailable

#### Scenario: Category already budgeted
- **GIVEN** Abril 2027's Plan already has a Budget for "Mercado"
- **WHEN** a Partner opens "Copiar do mês anterior" in Abril 2027
- **THEN** Março 2027's Budget for "Mercado" is listed as unavailable

### Requirement: Copying an item whose Category or Reserve is archived
A chosen item whose Category or Reserve is archived SHALL be marked as such, and the Partner SHALL choose an active Category or Reserve for it, or discard it, before the copy is confirmed. A Budget whose Category is no longer Variable SHALL be treated the same way. A Planned contribution SHALL NOT move to a Reserve that already has one in this Plan, nor a Budget to a Category that already has one.

#### Scenario: Archived Category
- **GIVEN** Março 2027's Planned bill "Academia" is in the archived Category "Academia"
- **WHEN** a Partner copies Março 2027's items into Abril 2027
- **THEN** "Academia" is marked "Categoria arquivada", and the copy cannot be confirmed until a Partner chooses an active Category for it or discards it

#### Scenario: Budget's Category became Fixed
- **GIVEN** Fevereiro 2027's Budget for "Assinaturas", which has since become Fixed, and the Current Period is Março 2027
- **WHEN** a Partner copies Fevereiro 2027's items into Março 2027
- **THEN** the Budget is marked, and the copy cannot be confirmed until a Partner chooses a Variable Category for it or discards it

### Requirement: A past Period's Plan compares planned and actual
A Plan of an earlier Period SHALL show, for incomes, bills and contributions, the planned total and the total of the linked Transactions for its fulfilled items, with their Difference, and apart from them the planned total of the items never fulfilled. For Budgets it SHALL show the planned total, the spent total and their Difference. It SHALL show the Period's Leftover. It SHALL offer no edits, "Registrar", "Vincular", "Desvincular" or "Lançar".

#### Scenario: Last month
- **GIVEN** the Current Period is Março 2027 and Fevereiro 2027 planned R$ 4.000,00 in bills, of which R$ 3.800,00 were fulfilled by Transactions for R$ 3.950,00 and R$ 200,00 never were
- **WHEN** a Partner views Fevereiro 2027's Plan
- **THEN** bills read R$ 3.800,00 planned and R$ 3.950,00 actual, a Difference of −R$ 150,00, and R$ 200,00 not paid, and the Plan cannot be changed

#### Scenario: Budgets last month
- **GIVEN** the Current Period is Março 2027 and Fevereiro 2027's Budgets total R$ 1.100,00, of which R$ 1.050,00 was spent
- **WHEN** a Partner views Fevereiro 2027's Plan
- **THEN** Budgets read R$ 1.100,00 planned, R$ 1.050,00 spent and a Difference of +R$ 50,00

## ADDED Requirements

### Requirement: A fulfilled item's Difference
A fulfilled Planned item SHALL show its Difference, signed by its effect on the Leftover: for an income, its Transaction's amount less the planned amount; for a bill or a contribution, the planned amount less its Transaction's amount. It SHALL be shown with its sign, "+R$ 10,00" or "−R$ 32,00", in green when positive and red when negative, except a contribution's, which has no colour. A zero Difference SHALL NOT be shown. A pending item SHALL have none.

#### Scenario: Power bill above the estimate
- **GIVEN** the Planned bill "Luz" of R$ 180,00 is fulfilled by an Expense of R$ 212,00
- **WHEN** a Partner views the Plan
- **THEN** "Luz" shows −R$ 32,00 in red

#### Scenario: Power bill below the estimate
- **GIVEN** the Planned bill "Luz" of R$ 180,00 is fulfilled by an Expense of R$ 170,00
- **WHEN** a Partner views the Plan
- **THEN** "Luz" shows +R$ 10,00 in green

#### Scenario: Higher salary
- **GIVEN** the Planned income "Salário Ana" of R$ 6.000,00 is fulfilled by an Income of R$ 6.200,00
- **WHEN** a Partner views the Plan
- **THEN** "Salário Ana" shows +R$ 200,00 in green

#### Scenario: More set aside
- **GIVEN** the Planned contribution to "Caixinha" of R$ 1.000,00 is fulfilled by a Contribution of R$ 1.200,00
- **WHEN** a Partner views the Plan
- **THEN** "Caixinha" shows −R$ 200,00 with no colour

### Requirement: A Budget's Difference
Once a Budget's Period has ended, the Budget SHALL show its Difference: its amount less what it spent, with the same sign and colours as a bill's. While its Period is the Current or next one, it SHALL show what is left or that it is overspent instead.

#### Scenario: Feira under budget
- **GIVEN** the Current Period is Março 2027 and Fevereiro 2027's Budget of R$ 300,00 for "Feira" spent R$ 250,00
- **WHEN** a Partner views Fevereiro 2027's Plan
- **THEN** "Feira" shows +R$ 50,00 in green

#### Scenario: Current Period
- **GIVEN** the Current Period is Março 2027 and its Budget of R$ 300,00 for "Feira" has spent R$ 250,00
- **WHEN** a Partner views Março 2027's Plan
- **THEN** "Feira" shows R$ 50,00 left, and no Difference

### Requirement: A group's Difference
Each group's header SHALL show the sum of the Differences of its fulfilled items, with the same sign and colours. Pending items SHALL NOT count. The Budgets group SHALL show it only once its Period has ended. A group with no Difference to sum SHALL show none.

#### Scenario: Bills so far
- **GIVEN** Março 2027's bills "Luz", planned R$ 180,00 and paid R$ 212,00, and "Água", planned R$ 90,00 and paid R$ 80,00, and "Internet", pending
- **WHEN** a Partner views the Plan
- **THEN** the bills group's header shows −R$ 22,00 in red
