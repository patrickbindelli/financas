# plan Specification

## Purpose

Defines the Plan: what the couple expects for one Period, as Planned incomes, Planned bills and Planned contributions with their dates, how each Planned item is fulfilled by a Transaction, the Projected leftover, and how a Plan is copied from the previous Period.

## Requirements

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

### Requirement: A Planned income has a name, an amount, an Earner and an Expected date
A Planned income SHALL have a name, a positive amount, an Earner and an Expected date. Each is required.

#### Scenario: Salary
- **WHEN** a Partner adds a Planned income "Salário Ana" of R$ 6.000,00, earned by Ana, expected on 05/03/2027, to Março 2027
- **THEN** it is saved as a pending Planned income

#### Scenario: Zero amount
- **WHEN** a Partner adds a Planned income of R$ 0,00
- **THEN** the system rejects it

### Requirement: A Planned bill has a name, an amount, a Category and a Due date
A Planned bill SHALL have a name, a positive amount, an active Category of either Kind, including the Card bill's Category, and a Due date. Each is required. A Planned bill SHALL NOT have a Spender.

#### Scenario: Card bill
- **WHEN** a Partner adds a Planned bill "Cartão" of R$ 2.500,00 in "Cartão de crédito", due on 10/03/2027, to Março 2027
- **THEN** it is saved as a pending Planned bill

#### Scenario: Archived Category
- **GIVEN** "Academia" is an archived Category
- **WHEN** a Partner adds a Planned bill in "Academia"
- **THEN** the system rejects it

### Requirement: A Planned contribution has an amount, a Reserve and an Expected date
A Planned contribution SHALL have a positive amount, an active Reserve and an Expected date, and SHALL be shown under its Reserve's name. A Plan SHALL have at most one Planned contribution per Reserve.

#### Scenario: Monthly contribution
- **WHEN** a Partner adds a Planned contribution of R$ 1.000,00 to "Caixinha", expected on 06/03/2027, to Março 2027
- **THEN** it is saved as a pending Planned contribution, shown as "Caixinha"

#### Scenario: Second contribution to the same Reserve
- **GIVEN** Março 2027's Plan has a Planned contribution to "Caixinha"
- **WHEN** a Partner adds another Planned contribution to "Caixinha" in Março 2027
- **THEN** the system rejects it

#### Scenario: Archived Reserve
- **GIVEN** "Viagem" is an archived Reserve
- **WHEN** a Partner adds a Planned contribution to "Viagem"
- **THEN** the system rejects it

### Requirement: A Planned item's date is in or next to its Period
A Planned item's Due date or Expected date SHALL fall in the item's Period or in the Period just before or just after it. It MAY be later than today.

#### Scenario: Salary paid a day early
- **WHEN** a Partner adds a Planned income to Fevereiro 2027 expected on 30/01/2027
- **THEN** it is saved, though the date falls in Janeiro 2027

#### Scenario: Too far
- **WHEN** a Partner adds a Planned bill to Março 2027 due on 15/05/2027
- **THEN** the system rejects it

### Requirement: Only the Current and next Period's Plans can change
Planned items SHALL be added, edited and deleted only in the Current Period's Plan and the next Period's Plan. Plans of earlier Periods SHALL be read-only. A Planned item SHALL stay in the Period it was added to.

#### Scenario: Planning next month
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner adds a Planned bill to Abril 2027
- **THEN** it is saved

#### Scenario: A past Plan
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner tries to edit, add or delete a Planned item in Fevereiro 2027
- **THEN** the system rejects it

### Requirement: The Plan needs an Opening balance
Without an Opening balance, the Plan page SHALL offer to set one up, as the home page does, and Planned items SHALL NOT be added.

#### Scenario: No Opening balance
- **GIVEN** no Opening balance has been set
- **WHEN** a Partner opens the Plan page
- **THEN** it asks for the Opening balance first

### Requirement: A Planned item is fulfilled by one Transaction
A Planned item SHALL be pending until it is linked to a Transaction, and SHALL then be fulfilled. A Planned item SHALL be linked to at most one Transaction, and a Transaction to at most one Planned item. The Transaction SHALL be of the item's kind (Income, Expense or Contribution) and count toward the item's Period. A refund SHALL NOT fulfil a Planned bill.

#### Scenario: Two salaries
- **GIVEN** Ana's salary arrives in two parts, planned as two Planned incomes
- **WHEN** a Partner links each part's Income to its own Planned income
- **THEN** both Planned incomes are fulfilled

#### Scenario: One Transaction, two items
- **GIVEN** an Income is linked to the Planned income "Salário Ana"
- **WHEN** a Partner tries to link the same Income to "Salário Bruno"
- **THEN** the system rejects it

#### Scenario: Wrong Period
- **GIVEN** a Planned bill in Março 2027 and an Expense that counts toward Fevereiro 2027
- **WHEN** a Partner tries to link them
- **THEN** the system rejects it

### Requirement: A link allows a different Category, Earner, date and amount
A Planned bill SHALL accept an Expense in any Category, and a Planned income an Income from any Earner. A Planned contribution SHALL accept only a Contribution to its own Reserve. A linked Transaction's date and amount MAY differ from the item's.

#### Scenario: Rent paid late and higher
- **GIVEN** the Planned bill "Aluguel" of R$ 2.000,00 due on 10/03/2027
- **WHEN** a Partner links an Expense of R$ 2.100,00 dated 12/03/2027 in "Moradia"
- **THEN** "Aluguel" is fulfilled

#### Scenario: Contribution to another Reserve
- **GIVEN** a Planned contribution to "Caixinha"
- **WHEN** a Partner tries to link a Contribution to "Investimentos"
- **THEN** the system rejects it

### Requirement: Recording a Planned item
A pending Planned item in an editable Plan SHALL offer "Registrar". It SHALL open the Transaction form with the kind, amount and description (the item's name) filled in, plus the Earner of a Planned income, the Category of a Planned bill, or the Reserve of a Planned contribution, all editable. The date SHALL default to today. Saving SHALL record the Transaction and link it to the item together.

#### Scenario: Paying the Card bill
- **GIVEN** the pending Planned bill "Cartão" of R$ 2.500,00 in "Cartão de crédito"
- **WHEN** a Partner chooses "Registrar", changes the amount to R$ 2.430,00 and saves
- **THEN** an Expense of R$ 2.430,00 in "Cartão de crédito" described "Cartão" is recorded, and "Cartão" is fulfilled by it

#### Scenario: Archived Category
- **GIVEN** a pending Planned bill whose Category was archived after it was added
- **WHEN** a Partner chooses "Registrar"
- **THEN** the form asks for an active Category before it can be saved

#### Scenario: Another date
- **GIVEN** the Current Period is Março 2027 and Abril 2027's Plan has the pending Planned bill "Aluguel"
- **WHEN** a Partner chooses "Registrar", changes the date to yesterday and saves
- **THEN** the Expense is recorded in Abril 2027 and fulfils "Aluguel"

#### Scenario: Kind or Period changed
- **GIVEN** a Partner chose "Registrar" on a pending Planned bill
- **WHEN** they change the kind to Receita, or the Period to one other than the item's, and save
- **THEN** the Transaction is recorded without a link, and the item stays pending

#### Scenario: Item deleted meanwhile
- **GIVEN** a Partner chose "Registrar" on a pending Planned item, and the other Partner deletes that item
- **WHEN** the first Partner saves
- **THEN** the system says the item no longer exists, and saving again records the Transaction without a link

### Requirement: Quick recording on the row
A pending Planned item in an editable Plan SHALL offer on its row, not only behind "⋯", "Pagar" (bill), "Receber" (income) or "Guardar" (contribution). It SHALL show the item's amount, which the Partner MAY change, and confirming SHALL record and link a Transaction dated today, in the item's Period, with the item's name and its Category, Earner or Reserve. An item whose Category or Reserve is archived SHALL offer "Registrar" instead. A fulfilled item's actual amount SHALL open its Transaction.

#### Scenario: Rent paid for a different amount
- **GIVEN** the pending Planned bill "Aluguel" of R$ 2.000,00 in "Moradia"
- **WHEN** a Partner chooses "Pagar" on its row, changes the amount to R$ 2.100,00 and confirms
- **THEN** an Expense of R$ 2.100,00 in "Moradia" dated today is recorded, and "Aluguel" is fulfilled by it

#### Scenario: Archived Category
- **GIVEN** a pending Planned bill whose Category is archived
- **WHEN** a Partner views its row
- **THEN** the row offers "Registrar", which opens the Transaction form, instead of "Pagar"

#### Scenario: Correcting the actual amount
- **GIVEN** the Planned bill "Aluguel" is fulfilled by an Expense of R$ 2.100,00
- **WHEN** a Partner chooses that amount on the row
- **THEN** the Expense opens for editing

### Requirement: Linking a recorded Transaction
A pending Planned item in an editable Plan SHALL offer "Vincular", listing the Transactions of its Period that are not linked and could fulfil it. Choosing one SHALL link it. A fulfilled item SHALL offer "Desvincular", which makes it pending again and keeps the Transaction.

#### Scenario: Rent recorded through quick-add
- **GIVEN** an Expense "Aluguel" recorded through quick-add in Março 2027, and the pending Planned bill "Aluguel" in Março 2027
- **WHEN** a Partner chooses "Vincular" on the Planned bill
- **THEN** the Expense is listed, and choosing it fulfils the Planned bill

#### Scenario: Only qualifying Transactions are listed
- **GIVEN** a pending Planned contribution to "Caixinha"
- **WHEN** a Partner chooses "Vincular"
- **THEN** only the Period's unlinked Contributions to "Caixinha" are listed

#### Scenario: Unlinking
- **GIVEN** the Planned bill "Aluguel" is fulfilled by an Expense
- **WHEN** a Partner chooses "Desvincular"
- **THEN** "Aluguel" is pending again and the Expense is unchanged

### Requirement: A link ends when its Transaction no longer qualifies
When a linked Transaction is deleted, moved to another Period, changes kind, becomes a refund, or, for a Contribution, changes Reserve, the link SHALL end and the Planned item SHALL be pending again. The Transaction change itself SHALL be saved.

#### Scenario: Linked Expense deleted
- **GIVEN** the Planned bill "Aluguel" is fulfilled by an Expense
- **WHEN** a Partner deletes that Expense
- **THEN** "Aluguel" is pending again

#### Scenario: Linked Income moved
- **GIVEN** the Planned income "Salário Ana" in Março 2027 is fulfilled by an Income
- **WHEN** a Partner moves that Income to Abril 2027
- **THEN** the Income is saved in Abril 2027 and "Salário Ana" is pending again

### Requirement: Deleting or editing a fulfilled Planned item
Deleting a fulfilled Planned item SHALL keep its Transaction. A fulfilled Planned item SHALL stay editable, except that a Planned contribution's Reserve SHALL NOT change to one its Transaction does not go to.

#### Scenario: Planned amount corrected
- **GIVEN** the Planned bill "Aluguel" of R$ 2.000,00 is fulfilled by an Expense of R$ 2.100,00
- **WHEN** a Partner changes the planned amount to R$ 2.100,00
- **THEN** it is saved, and "Aluguel" stays fulfilled

#### Scenario: Reserve changed
- **GIVEN** a Planned contribution to "Caixinha" is fulfilled by a Contribution to "Caixinha"
- **WHEN** a Partner changes the Planned contribution's Reserve to "Investimentos"
- **THEN** the system rejects it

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

### Requirement: The Projected leftover is shown for the Current and next Period
The Projected leftover SHALL be shown for the Current Period and the next Period when they have a Plan. It SHALL NOT be shown for earlier Periods, whose pending items did not happen.

#### Scenario: A past Period
- **GIVEN** the Current Period is Março 2027 and Fevereiro 2027 has a Plan
- **WHEN** a Partner views Fevereiro 2027's Plan
- **THEN** no Projected leftover is shown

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

### Requirement: Copied dates move one Period
A copied item's date SHALL move to the Period after the one the date falls in, keeping its place there: a Period's first day moves to the next Period's first day, and any other day to the same day of the next month. When that day does not exist or falls outside that Period, the date SHALL be that Period's last day.

#### Scenario: Ordinary day
- **WHEN** an item due on 10/02/2027 is copied from Fevereiro 2027 into Março 2027
- **THEN** the copy is due on 10/03/2027

#### Scenario: Day missing in the next month
- **WHEN** an item expected on 30/01/2027 is copied from Janeiro 2027 into Fevereiro 2027
- **THEN** the copy is expected on 27/02/2027, Fevereiro 2027's last day

#### Scenario: First day of the Period
- **WHEN** an item expected on 31/01/2027, Fevereiro 2027's first day, is copied into Março 2027
- **THEN** the copy is expected on 28/02/2027, Março 2027's first day

#### Scenario: Date in the Period before
- **GIVEN** Fevereiro 2027's Planned income "Salário Ana" is expected on 30/01/2027, in Janeiro 2027
- **WHEN** it is copied into Março 2027
- **THEN** the copy is expected on 27/02/2027, still a day before its Period starts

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

### Requirement: Adding items in place
An editable Plan SHALL offer a form on the page itself, above its groups, to add a Planned item without opening a dialog. After an item is added, the form SHALL be ready for the next one, keeping the kind and the date. On a phone, the form MAY start folded behind "Novo item" and open in place.

#### Scenario: Several bills in a row
- **GIVEN** Abril 2027's Plan is editable
- **WHEN** a Partner adds "Aluguel" and then "Internet" as Planned bills from the form on the page
- **THEN** both are in the Plan, and after each one the form is empty again except for the kind and the date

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

### Requirement: Late items are marked
Every item SHALL show its state, each label in sentence case: "Pendente", "Paga", "Recebida" or "Guardada". A pending Planned bill whose Due date is before today SHALL be marked "Atrasada", and a pending Planned income whose Expected date is before today "Não recebida", each standing out from pending and fulfilled items. Fulfilled items and Planned contributions SHALL NOT be marked late.

#### Scenario: Unpaid bill
- **GIVEN** today is 12/03/2027 and the Planned bill "Internet" due on 10/03/2027 is pending
- **WHEN** a Partner views the Plan
- **THEN** "Internet" is marked "Atrasada"

#### Scenario: Paid late
- **GIVEN** today is 12/03/2027 and the Planned bill "Internet" due on 10/03/2027 is fulfilled
- **WHEN** a Partner views the Plan
- **THEN** "Internet" is not marked late, and shows "Paga"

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
