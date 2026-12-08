# Spec Delta

## ADDED Requirements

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

## MODIFIED Requirements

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
