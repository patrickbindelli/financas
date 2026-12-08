# transactions Specification

## Purpose

Lets the Partners record the money that moves in and out of the shared pool as Incomes and Expenses, correct those records, and browse them Period by Period.

## Requirements

### Requirement: An Income has an Earner and a positive amount
An Income SHALL have a positive amount and an Earner, who is one of the two Partners. An Income SHALL NOT have a Category.

#### Scenario: Recording an Income
- **WHEN** a Partner records an Income of R$ 8.000,00 with Earner Ana
- **THEN** it is saved as Ana's Income

#### Scenario: Zero or negative Income
- **WHEN** a Partner tries to save an Income of R$ 0,00
- **THEN** the system rejects it

### Requirement: An Expense has an active Category
An Expense SHALL belong to a Category. A new Expense, or an Expense moved to another Category, SHALL only use an active Category. An Expense SHALL NOT have an Earner.

#### Scenario: Recording an Expense
- **WHEN** a Partner records an Expense of R$ 320,50 in "Mercado"
- **THEN** it is saved as a "Mercado" Expense

#### Scenario: Missing Category
- **WHEN** a Partner tries to save an Expense without a Category
- **THEN** the system rejects it

#### Scenario: Archived Category not offered
- **GIVEN** "Educação" is archived
- **WHEN** a Partner picks a Category for a new Expense
- **THEN** "Educação" is not among the choices

#### Scenario: Card bill
- **WHEN** a Partner records the R$ 2.450,00 bill of one card under "Cartão de crédito"
- **THEN** it is saved as one Expense in that Category, like any other

### Requirement: Past Expenses keep an archived Category
An existing Expense SHALL keep its Category when that Category is archived, and the Category SHALL be shown as archived next to it. Editing the Expense without changing its Category SHALL keep the archived Category.

#### Scenario: Category archived after use
- **GIVEN** an Expense in "Educação"
- **WHEN** "Educação" is archived
- **THEN** the Expense still shows "Educação (arquivada)"

#### Scenario: Editing the amount only
- **GIVEN** an Expense in the archived "Educação"
- **WHEN** a Partner changes only its amount and saves
- **THEN** it is saved and stays in "Educação"

### Requirement: A refund is a negative Expense
A Partner SHALL be able to record a refund as an Expense marked "Estorno", which stores its amount as negative in the chosen Category. Refunds SHALL be shown as negative amounts.

#### Scenario: Recording a refund
- **WHEN** a Partner records an Expense of R$ 200,00 in "Lazer" with "Estorno" on
- **THEN** it is saved as an Expense of -R$ 200,00 in "Lazer" and shown as a refund

#### Scenario: Category total goes negative
- **GIVEN** a Period with no other "Lazer" Expenses
- **WHEN** a refund of R$ 200,00 in "Lazer" counts toward it
- **THEN** that Period's "Lazer" spending is -R$ 200,00

### Requirement: A Transaction happened on or before today
A Transaction's date SHALL be today or earlier in São Paulo time, and SHALL NOT be earlier than the Opening balance date.

#### Scenario: Future date
- **GIVEN** today is 10/03/2027
- **WHEN** a Partner tries to save a Transaction dated 11/03/2027
- **THEN** the system rejects it

#### Scenario: Before the Opening balance
- **GIVEN** the Opening balance is dated 01/02/2027
- **WHEN** a Partner tries to save a Transaction dated 31/01/2027
- **THEN** the system rejects it with a message that the Opening balance already includes it

### Requirement: The description is optional
A Transaction MAY have a description. Where a Transaction without a description is listed, the system SHALL show its Category name for an Expense and "Receita de <Earner>" for an Income.

#### Scenario: Expense without description
- **WHEN** a Partner saves an Expense in "Farmácia" with no description
- **THEN** it is listed as "Farmácia"

#### Scenario: Income without description
- **WHEN** a Partner saves an Income with Earner Ana and no description
- **THEN** it is listed as "Receita de Ana"

### Requirement: Partners edit and delete any Transaction
Either Partner SHALL be able to edit any field of any Transaction, or delete it, whoever recorded it. Deleting SHALL ask for confirmation and SHALL remove the Transaction permanently. When both Partners save changes to the same Transaction, the last save SHALL win.

#### Scenario: Editing the other Partner's Transaction
- **GIVEN** Bruno recorded an Expense of R$ 50,00
- **WHEN** Ana changes it to R$ 55,00
- **THEN** both Partners see R$ 55,00

#### Scenario: Deleting
- **WHEN** a Partner deletes a Transaction and confirms
- **THEN** it no longer appears anywhere, and it is no longer counted in any total

#### Scenario: Cancelling a delete
- **WHEN** a Partner starts deleting a Transaction and cancels the confirmation
- **THEN** the Transaction is unchanged

### Requirement: Quick-add
The app SHALL offer a quick-add form that opens on the amount with a numeric keypad, defaults to Expense, today's date and the Period that date falls in, and defaults an Income's Earner to the signed-in Partner. Active Categories SHALL be offered most-used first.

#### Scenario: Recording an Expense in few steps
- **WHEN** a Partner opens quick-add, types `45,90`, picks "Mercado" and saves
- **THEN** an Expense of R$ 45,90 in "Mercado", dated today, is saved

#### Scenario: Earner default
- **WHEN** Ana switches quick-add to Income
- **THEN** the Earner is preset to Ana and can be changed to Bruno

#### Scenario: Most-used Category first
- **GIVEN** most Expenses so far are in "Mercado"
- **WHEN** a Partner opens the Category choice in quick-add
- **THEN** "Mercado" is offered first

### Requirement: Undo after quick-add
After saving, quick-add SHALL clear for another entry and confirm the save with a "Desfazer" action. Using "Desfazer" SHALL delete the Transaction just saved.

#### Scenario: Undoing a save
- **WHEN** a Partner saves a Transaction in quick-add and taps "Desfazer"
- **THEN** the Transaction is removed and is not counted anywhere

#### Scenario: Ready for the next one
- **WHEN** a Partner saves a Transaction in quick-add
- **THEN** the form is empty again, with the amount ready for typing

### Requirement: Transactions are listed by Period
The Transactions page SHALL show one Period at a time, opening on the Current Period. It SHALL list that Period's Transactions newest first, grouped by date, under the Period's Income, Expenses and Leftover. Partners SHALL be able to step to the previous and next browsable Period.

#### Scenario: Opening the page
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner opens the Transactions page
- **THEN** it shows Março 2027 with its totals and its Transactions newest first

#### Scenario: Moved Transaction
- **GIVEN** a salary dated 30/01/2027 was moved to Fevereiro 2027
- **WHEN** a Partner views Fevereiro 2027
- **THEN** the salary is listed there, and not in Janeiro 2027

### Requirement: Filtering a Period's Transactions
On the Transactions page, Partners SHALL be able to narrow the listed Transactions by Category, by Earner, and by text found in the description. The Period's totals SHALL stay those of the whole Period.

#### Scenario: Filtering by Category
- **WHEN** a Partner filters Março 2027 by "Mercado"
- **THEN** only "Mercado" Expenses are listed

#### Scenario: Searching descriptions
- **WHEN** a Partner searches for "farmacia" in a Period with an Expense described "Farmácia São João"
- **THEN** that Expense is listed, ignoring case and accents

#### Scenario: Filtering by Earner
- **WHEN** a Partner filters by Earner Bruno
- **THEN** only Bruno's Incomes are listed

### Requirement: Transactions are reachable from the navigation
The app's navigation SHALL include the Transactions page, and quick-add SHALL be reachable from every signed-in page.

#### Scenario: On a phone
- **WHEN** a Partner opens any signed-in page on a phone
- **THEN** the bottom bar links to "Transações", and quick-add can be opened from that page
