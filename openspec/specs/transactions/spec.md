# transactions Specification

## Purpose

Lets the Partners record the money that moves in and out of the shared pool as Incomes, Expenses, and Contributions to and Withdrawals from Reserves, correct those records, and browse them Period by Period.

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
A Partner SHALL be able to record a refund as an Expense marked "Estorno", which stores its amount as negative in the chosen Category. Totals SHALL count a refund as a negative Expense. Where a refund is listed as a Transaction, it SHALL be shown as money coming back: marked "Estorno", with a "+" and its amount without a minus sign.

#### Scenario: Recording a refund
- **WHEN** a Partner records an Expense of R$ 200,00 in "Lazer" with "Estorno" on
- **THEN** it is saved as an Expense of -R$ 200,00 in "Lazer", and listed as an "Estorno" of + R$ 200,00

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
A Transaction MAY have a description. Where a Transaction without a description is listed, the system SHALL show its Category name for an Expense, "Receita de <Earner>" for an Income, "Guardado em <Reserve>" for a Contribution and "Resgatado de <Reserve>" for a Withdrawal.

#### Scenario: Expense without description
- **WHEN** a Partner saves an Expense in "Farmácia" with no description
- **THEN** it is listed as "Farmácia"

#### Scenario: Income without description
- **WHEN** a Partner saves an Income with Earner Ana and no description
- **THEN** it is listed as "Receita de Ana"

#### Scenario: Contribution without description
- **WHEN** a Partner saves a Contribution to "Caixinha" with no description
- **THEN** it is listed as "Guardado em Caixinha"

#### Scenario: Withdrawal without description
- **WHEN** a Partner saves a Withdrawal from "Caixinha" with no description
- **THEN** it is listed as "Resgatado de Caixinha"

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
The app SHALL offer a quick-add form that opens on the amount with a numeric keypad, defaults to Expense, today's date and the Period that date falls in, and defaults an Income's Earner to the signed-in Partner. The form SHALL offer three kinds, "Despesa", "Receita" and "Reserva". "Reserva" SHALL offer "Guardar" (Contribution) and "Resgatar" (Withdrawal), defaulting to "Guardar", and a choice of active Reserves. Active Categories SHALL be offered most-used first, each with its colour and icon.

#### Scenario: Recording an Expense in few steps
- **WHEN** a Partner opens quick-add, types `4590`, picks "Mercado" and saves
- **THEN** an Expense of R$ 45,90 in "Mercado", dated today, is saved

#### Scenario: Earner default
- **WHEN** Ana switches quick-add to Income
- **THEN** the Earner is preset to Ana and can be changed to Bruno

#### Scenario: Most-used Category first
- **GIVEN** most Expenses so far are in "Mercado"
- **WHEN** a Partner opens the Category choice in quick-add
- **THEN** "Mercado" is offered first

#### Scenario: Recording a Contribution
- **WHEN** a Partner opens quick-add, types `50000`, switches to "Reserva", picks "Caixinha" and saves
- **THEN** a Contribution of R$ 500,00 to "Caixinha", dated today, is saved

#### Scenario: Recording a Withdrawal
- **WHEN** a Partner switches quick-add to "Reserva", chooses "Resgatar", picks "Caixinha" and saves an amount
- **THEN** a Withdrawal from "Caixinha" is saved

### Requirement: Undo after quick-add
After saving, quick-add SHALL clear the amount, description, Category and Reserve for another entry, keep the date and the kind of the Transaction just saved, including "Guardar" or "Resgatar", and confirm the save with a "Desfazer" action. Using "Desfazer" SHALL delete the Transaction just saved.

#### Scenario: Undoing a save
- **WHEN** a Partner saves a Transaction in quick-add and taps "Desfazer"
- **THEN** the Transaction is removed and is not counted anywhere

#### Scenario: Ready for the next one
- **WHEN** a Partner saves an Expense dated 03/03/2027 in quick-add
- **THEN** the amount is empty and ready for typing, and the form is still on Expense dated 03/03/2027

#### Scenario: After a Withdrawal
- **WHEN** a Partner saves a Withdrawal in quick-add
- **THEN** the form is still on "Reserva" with "Resgatar" chosen, and no Reserve is picked

### Requirement: Transactions are listed by Period
The Transactions page SHALL show one Period at a time, opening on the Current Period. It SHALL list that Period's Transactions as a vertical timeline, newest date first, with each date shown once together with that day's Expenses total, under the Period's Income, Expenses and Leftover. Partners SHALL be able to step to the previous and next browsable Period.

#### Scenario: Opening the page
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner opens the Transactions page
- **THEN** it shows Março 2027 with its totals and its Transactions on a timeline, newest date first

#### Scenario: Day total
- **GIVEN** on 03/03/2027 there are Expenses of R$ 40,00 and R$ 60,00, a refund of R$ 10,00 and an Income
- **WHEN** a Partner views that day on the timeline
- **THEN** the day shows R$ 90,00 of Expenses

#### Scenario: Moved Transaction
- **GIVEN** a salary dated 30/01/2027 was moved to Fevereiro 2027
- **WHEN** a Partner views Fevereiro 2027
- **THEN** the salary is listed there, and not in Janeiro 2027

### Requirement: Filtering a Period's Transactions
On the Transactions page, Partners SHALL be able to narrow the listed Transactions by Category, by Partner ("Quem"), and by text found in the description. Filtering by a Partner SHALL list the Incomes they are the Earner of, the Expenses they or "Casal" are the Spender of, and every Contribution and Withdrawal, since those belong to the couple. Filtering by a Category SHALL list only Expenses. The Period's totals SHALL stay those of the whole Period.

#### Scenario: Filtering by Category
- **WHEN** a Partner filters Março 2027 by "Mercado"
- **THEN** only "Mercado" Expenses are listed

#### Scenario: Searching descriptions
- **WHEN** a Partner searches for "farmacia" in a Period with an Expense described "Farmácia São João"
- **THEN** that Expense is listed, ignoring case and accents

#### Scenario: Filtering by Earner
- **WHEN** a Partner filters by Bruno
- **THEN** Bruno's Incomes are listed

#### Scenario: Filtering by Partner
- **GIVEN** a Period with Bruno's salary, an Expense with Spender Bruno, an Expense with Spender "Casal" and an Expense with Spender Ana
- **WHEN** a Partner filters by Bruno
- **THEN** the salary, Bruno's Expense and the "Casal" Expense are listed, and Ana's Expense is not

#### Scenario: Contributions when filtering by Partner
- **GIVEN** a Period with a Contribution to "Caixinha"
- **WHEN** a Partner filters by Ana
- **THEN** the Contribution is listed

### Requirement: Transactions are reachable from the navigation
The app's navigation SHALL include the Transactions page, and a single "Adicionar" action SHALL be reachable from every signed-in page. On a phone it SHALL open quick-add. On a desktop layout it SHALL open the Transactions page with the entry row focused.

#### Scenario: On a phone
- **WHEN** a Partner opens any signed-in page on a phone
- **THEN** the bottom bar links to "Transações", and quick-add can be opened from that page

#### Scenario: On a desktop
- **WHEN** a Partner chooses "Adicionar" in the sidebar on any signed-in page
- **THEN** the Transactions page opens on the Current Period with the entry row's amount focused

### Requirement: An Expense has a Spender
Every Expense SHALL have a Spender: one of the two Partners, or the couple, shown as "Casal". The Spender SHALL NOT change any total. An Income SHALL NOT have a Spender.

#### Scenario: Recording an Expense for one Partner
- **WHEN** a Partner records an Expense of R$ 80,00 in "Lazer" with Spender Bruno
- **THEN** it is saved as Bruno's Expense, and the Period's totals are the same as if the Spender were Ana

#### Scenario: Recording a shared Expense
- **WHEN** a Partner records the rent under "Moradia" with Spender "Casal"
- **THEN** it is saved as the couple's Expense

### Requirement: The Spender has a default
When a Partner records an Expense, the Spender SHALL default to the Recorder for a Variable Category other than the Card bill Category, and to "Casal" for a Fixed Category or the Card bill Category. Picking another Category SHALL reapply the default until the Partner chooses a Spender themselves.

#### Scenario: Variable Category
- **WHEN** Ana records an Expense in "Mercado" without choosing a Spender
- **THEN** its Spender is Ana

#### Scenario: Fixed Category
- **WHEN** Ana records an Expense in "Moradia" without choosing a Spender
- **THEN** its Spender is "Casal"

#### Scenario: Card bill
- **WHEN** Ana records a Card bill under "Cartão de crédito" without choosing a Spender
- **THEN** its Spender is "Casal"

#### Scenario: A chosen Spender is kept
- **GIVEN** Ana is recording an Expense in "Mercado" and has chosen Spender Bruno
- **WHEN** she changes the Category to "Moradia"
- **THEN** the Spender stays Bruno

### Requirement: Expenses recorded before Spenders existed get one
Every Expense recorded before Spenders existed SHALL get the Spender its default rule gives, using its Recorder and its current Category.

#### Scenario: Existing Variable Expense
- **GIVEN** Bruno recorded an Expense in "Farmácia" before Spenders existed
- **WHEN** a Partner views it afterwards
- **THEN** its Spender is Bruno

#### Scenario: Existing Fixed Expense
- **GIVEN** Bruno recorded an Expense in "Contas da casa" before Spenders existed
- **WHEN** a Partner views it afterwards
- **THEN** its Spender is "Casal"

### Requirement: The Recorder is shown in a Transaction's details
Every Transaction SHALL show its Recorder as "Lançado por <Partner>" in its details, whatever its kind.

#### Scenario: Income recorded by the other Partner
- **GIVEN** Ana recorded Bruno's salary
- **WHEN** a Partner opens that Income's details
- **THEN** they read "Lançado por Ana", and its Earner is Bruno

#### Scenario: Contribution
- **GIVEN** Bruno recorded a Contribution to "Caixinha"
- **WHEN** a Partner opens its details
- **THEN** they read "Lançado por Bruno"

### Requirement: Desktop entry row
On a desktop layout, the Transactions page SHALL have an entry row at the top of the list for recording a Transaction from the keyboard: amount, date, description, then Category and Spender for an Expense, Earner for an Income, or "Guardar" or "Resgatar" and a Reserve for "Reserva". Enter SHALL save it and leave a new entry row focused on the amount, keeping the date and kind of the one just saved.

#### Scenario: Catching up on a week
- **GIVEN** a Partner is on the Transactions page on a desktop
- **WHEN** they type an Expense dated 03/03/2027, press Enter, then type only an amount and a Category and press Enter
- **THEN** two Expenses dated 03/03/2027 are saved, and a new entry row is focused on the amount

#### Scenario: Invalid row
- **WHEN** a Partner presses Enter on an entry row with no Category for an Expense
- **THEN** nothing is saved, the Category cell shows the error, and the typed values stay

#### Scenario: Refund in the entry row
- **WHEN** a Partner presses "−" in the amount cell and types `5200` for an Expense in "Lazer"
- **THEN** it is saved as a refund of R$ 52,00 in "Lazer"

#### Scenario: Contribution in the entry row
- **WHEN** a Partner switches the entry row to "Reserva", types `50000`, picks "Caixinha" and presses Enter
- **THEN** a Contribution of R$ 500,00 to "Caixinha" is saved

### Requirement: Desktop editing in place
On a desktop layout, a Partner SHALL be able to edit a listed Transaction in its row. Enter SHALL save the change, and Escape SHALL discard it. Edit and delete actions SHALL appear on the row when it is hovered or focused.

#### Scenario: Correcting an amount
- **WHEN** a Partner clicks an Expense of R$ 50,00 on a desktop, changes the amount to R$ 55,00 and presses Enter
- **THEN** it is saved as R$ 55,00 and the row shows it

#### Scenario: Discarding an edit
- **WHEN** a Partner changes a row's description and presses Escape
- **THEN** the row shows the original description and nothing is saved

### Requirement: The description suggests a Category
While a Partner types a description for an Expense, the app SHALL suggest past descriptions that match what was typed, ignoring case and accents. Choosing a suggestion SHALL fill in the description and the Category last used with it, if that Category is active. It SHALL NOT fill in the amount.

#### Scenario: Familiar place
- **GIVEN** an earlier Expense described "iFood" in "Alimentação fora"
- **WHEN** a Partner types "ifo" and chooses the suggestion "iFood"
- **THEN** the description is "iFood", the Category is "Alimentação fora", and the amount is unchanged

#### Scenario: Last Category archived
- **GIVEN** the last Expense described "Curso de inglês" is in the archived "Educação"
- **WHEN** a Partner chooses the suggestion "Curso de inglês"
- **THEN** the description is filled in and the Category is left for the Partner to pick

### Requirement: Listed Transactions show whose they are
Each listed Transaction SHALL show the avatar of its Earner (for an Income) or its Spender (for an Expense), with both Partners' avatars for "Casal" and for every Contribution and Withdrawal. It SHALL show the chip of its Category for an Expense and of its Reserve for a Contribution or Withdrawal.

#### Scenario: Partner's Expense
- **WHEN** a Partner views an Expense in "Mercado" whose Spender is Ana
- **THEN** it shows Ana's avatar and the "Mercado" chip

#### Scenario: Shared Expense
- **WHEN** a Partner views an Expense whose Spender is "Casal"
- **THEN** it shows both Partners' avatars

#### Scenario: Contribution
- **WHEN** a Partner views a Contribution to "Caixinha"
- **THEN** it shows both Partners' avatars and the "Caixinha" chip

### Requirement: A Contribution or Withdrawal has an active Reserve and a positive amount
A Contribution or a Withdrawal SHALL belong to a Reserve and have a positive amount. A new one, or one moved to another Reserve, SHALL only use an active Reserve. It SHALL NOT have a Category, an Earner or a Spender, because it belongs to the couple.

#### Scenario: Recording a Contribution
- **WHEN** a Partner records a Contribution of R$ 500,00 to "Caixinha"
- **THEN** it is saved, and "Caixinha" holds R$ 500,00 more

#### Scenario: Recording a Withdrawal
- **GIVEN** "Caixinha" holds R$ 1.000,00
- **WHEN** a Partner records a Withdrawal of R$ 300,00 from "Caixinha"
- **THEN** it is saved, and "Caixinha" holds R$ 700,00

#### Scenario: Missing Reserve
- **WHEN** a Partner tries to save a Contribution without a Reserve
- **THEN** the system rejects it

#### Scenario: Zero or negative amount
- **WHEN** a Partner tries to save a Contribution or a Withdrawal of R$ 0,00
- **THEN** the system rejects it

#### Scenario: Archived Reserve
- **GIVEN** "Viagem" is archived
- **WHEN** a Partner tries to save a Contribution to "Viagem"
- **THEN** the system rejects it

### Requirement: Past Contributions and Withdrawals keep an archived Reserve
An existing Contribution or Withdrawal SHALL keep its Reserve when that Reserve is archived, and the Reserve SHALL be shown as archived next to it. Its date, Period and description MAY still be edited. While its Reserve is archived, it SHALL NOT be deleted, moved to another Reserve, or have its amount or kind changed, because each would change the archived Reserve's balance.

#### Scenario: Reserve archived after use
- **GIVEN** a Withdrawal from "Viagem" emptied it, and "Viagem" was then archived
- **WHEN** a Partner views that Withdrawal
- **THEN** it shows "Viagem (arquivada)"

#### Scenario: Editing the description only
- **GIVEN** a Contribution to the archived "Viagem"
- **WHEN** a Partner changes only its description and saves
- **THEN** it is saved and stays with "Viagem"

#### Scenario: Changing the amount
- **GIVEN** a Contribution to the archived "Viagem"
- **WHEN** a Partner tries to change its amount
- **THEN** the system rejects it

#### Scenario: Deleting a Withdrawal
- **GIVEN** a Withdrawal from "Viagem" emptied it, and "Viagem" was then archived
- **WHEN** a Partner tries to delete that Withdrawal, turn it into an Expense, or move it to another Reserve
- **THEN** the system rejects it, and "Viagem" still holds R$ 0,00

### Requirement: Contributions and Withdrawals are listed as moves to and from a Reserve
Where a Contribution is listed as a Transaction, it SHALL show its amount with "−" in the normal text colour. A Withdrawal SHALL show its amount with "+" in the normal text colour. Neither SHALL use the colour of an Income.

#### Scenario: Listing a Contribution
- **WHEN** a Partner views a Contribution of R$ 500,00 to "Caixinha" in the Transactions list
- **THEN** it reads − R$ 500,00 in the normal text colour, with the "Caixinha" chip

#### Scenario: Listing a Withdrawal
- **WHEN** a Partner views a Withdrawal of R$ 300,00 from "Caixinha"
- **THEN** it reads + R$ 300,00 in the normal text colour, not in the Income colour

### Requirement: The phone's bottom bar has a "Mais" sheet
On a phone, the bottom bar SHALL show Início, Transações, Adicionar, Plano and "Mais", in that order. "Mais" SHALL slide up a sheet linking to every other page, Reservas and Categorias included. "Mais" SHALL be marked as the current item while a page in the sheet is open. On a desktop layout, the sidebar SHALL list every page.

#### Scenario: Reaching Categories on a phone
- **WHEN** a Partner chooses "Mais" on a phone
- **THEN** a sheet slides up with "Reservas" and "Categorias", and choosing one opens that page and closes the sheet

#### Scenario: Current item
- **GIVEN** a Partner is on the Reserves page on a phone
- **WHEN** they look at the bottom bar
- **THEN** "Mais" is marked as the current item

#### Scenario: Desktop sidebar
- **WHEN** a Partner opens any signed-in page on a desktop layout
- **THEN** the sidebar links to Início, Transações, Plano, Reservas and Categorias
