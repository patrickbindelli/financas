# reserves Specification

## Purpose

Lets the Partners keep Reserves, the pots of money they set aside from the shared pool, and see what each one holds: its Starting balance, Contributions, Withdrawals and Balance adjustments.

## Requirements

### Requirement: Every Reserve has a name and an appearance
A Reserve SHALL have a name, a colour from the Category palette and an icon from the Category icon set. Among active Reserves, names SHALL be unique, ignoring case and surrounding spaces. Wherever a Reserve is shown next to a Transaction, in a picker or in a list, it SHALL appear as a chip with its colour, icon and name.

#### Scenario: Creating a Reserve
- **WHEN** a Partner creates a Reserve named "Viagem" with a blue colour and a plane icon
- **THEN** "Viagem" is listed among the Reserves as a blue chip with a plane icon

#### Scenario: Duplicate name
- **GIVEN** an active Reserve named "Caixinha" exists
- **WHEN** a Partner creates or renames a Reserve to " caixinha "
- **THEN** the system rejects it with a message that the name is already in use

#### Scenario: Missing name
- **WHEN** a Partner tries to save a Reserve with an empty name
- **THEN** the system rejects it

### Requirement: A Reserve has a Starting balance
A Reserve SHALL have a Starting balance, entered when it is created and defaulting to R$ 0,00, for money it held before the app tracked it. The Starting balance SHALL NOT be negative, SHALL count as held since the Opening balance date, and SHALL NOT change the Expected balance or any Leftover. A Partner SHALL be able to change it later.

#### Scenario: Existing investments
- **GIVEN** an Expected balance of R$ 3.000,00
- **WHEN** a Partner creates "Investimentos" with a Starting balance of R$ 25.000,00
- **THEN** "Investimentos" holds R$ 25.000,00 and the Expected balance is still R$ 3.000,00

#### Scenario: A new pot
- **WHEN** a Partner creates "Viagem" without entering a Starting balance
- **THEN** "Viagem" holds R$ 0,00

### Requirement: A Reserve's balance
A Reserve's balance SHALL be its Starting balance, plus its Contributions, minus its Withdrawals, plus its Balance adjustments, across all Periods. It SHALL reflect each saved, edited or deleted Contribution, Withdrawal or Balance adjustment immediately.

#### Scenario: Calculating it
- **GIVEN** "Caixinha" has a Starting balance of R$ 1.000,00, Contributions of R$ 500,00 and R$ 300,00, a Withdrawal of R$ 200,00 and a Balance adjustment of +R$ 12,40
- **WHEN** a Partner views "Caixinha"
- **THEN** its balance reads R$ 1.612,40

### Requirement: A Reserve's balance never goes below zero
The system SHALL reject any save that would leave a Reserve's current balance below zero. This covers a new or edited Contribution, Withdrawal or Balance adjustment, a deleted Contribution or Balance adjustment, a Contribution or Withdrawal moved to another Reserve, and a changed Starting balance. Only the balance after all of a Reserve's movements is checked, not its balance on earlier dates.

#### Scenario: Withdrawing too much
- **GIVEN** "Caixinha" holds R$ 300,00
- **WHEN** a Partner tries to record a Withdrawal of R$ 300,01 from "Caixinha"
- **THEN** the system rejects it with a message that the Reserve would have a negative balance

#### Scenario: Withdrawing everything
- **GIVEN** "Caixinha" holds R$ 300,00
- **WHEN** a Partner records a Withdrawal of R$ 300,00 from "Caixinha"
- **THEN** it is saved and "Caixinha" holds R$ 0,00

#### Scenario: Deleting a Contribution that was spent
- **GIVEN** "Caixinha" has only a Contribution of R$ 500,00 and a Withdrawal of R$ 200,00
- **WHEN** a Partner tries to delete the Contribution
- **THEN** the system rejects it, and the Contribution is unchanged

#### Scenario: Moving a Contribution to another Reserve
- **GIVEN** "Caixinha" has only a Contribution of R$ 500,00 and a Withdrawal of R$ 200,00
- **WHEN** a Partner tries to change the Contribution's Reserve to "Viagem"
- **THEN** the system rejects it

#### Scenario: Backdated Withdrawal
- **GIVEN** "Caixinha" received a Contribution of R$ 500,00 on 10/03/2027 and holds R$ 500,00
- **WHEN** a Partner records a Withdrawal of R$ 400,00 from "Caixinha" dated 05/03/2027
- **THEN** it is saved, because only the current balance is checked

### Requirement: A Balance adjustment is entered as the real balance
A Partner SHALL record a Balance adjustment by entering the Reserve's real balance and a date, defaulting to the current balance and today. The system SHALL show the difference as a yield or a loss before saving, and store that difference. A difference of zero SHALL be rejected.

#### Scenario: Recording a yield
- **GIVEN** "Investimentos" holds R$ 10.400,00
- **WHEN** a Partner enters a real balance of R$ 10.432,17
- **THEN** the app shows "+R$ 32,17 de rendimento", and after saving "Investimentos" holds R$ 10.432,17

#### Scenario: Recording a loss
- **GIVEN** "Investimentos" holds R$ 10.400,00
- **WHEN** a Partner enters a real balance of R$ 10.388,00
- **THEN** the app shows "−R$ 12,00 de perda", and after saving "Investimentos" holds R$ 10.388,00

#### Scenario: No difference
- **GIVEN** "Investimentos" holds R$ 10.400,00
- **WHEN** a Partner enters a real balance of R$ 10.400,00
- **THEN** the system does not save an adjustment

### Requirement: A Balance adjustment stays out of the shared account
A Balance adjustment SHALL have a date and no Period. It SHALL NOT change the Expected balance or any Period's Leftover, and SHALL NOT be listed among Transactions.

#### Scenario: Yield in the totals
- **GIVEN** a Period with Leftover R$ 2.000,00 and an Expected balance of R$ 5.000,00
- **WHEN** a Partner records a yield of R$ 32,17 in "Investimentos" dated within that Period
- **THEN** the Leftover still reads R$ 2.000,00, the Expected balance still reads R$ 5.000,00, and no Transaction is listed for it

### Requirement: A Balance adjustment follows the Transaction date rules
A Balance adjustment's date SHALL be today or earlier in São Paulo time, and SHALL NOT be earlier than the Opening balance date.

#### Scenario: Future date
- **GIVEN** today is 10/03/2027
- **WHEN** a Partner tries to save a Balance adjustment dated 11/03/2027
- **THEN** the system rejects it

#### Scenario: Before the Opening balance
- **GIVEN** the Opening balance is dated 01/02/2027
- **WHEN** a Partner tries to save a Balance adjustment dated 31/01/2027
- **THEN** the system rejects it

### Requirement: Partners edit and delete Balance adjustments
Either Partner SHALL be able to change a Balance adjustment's difference and date, or delete it after confirming. Editing SHALL change the stored difference, not a real balance.

#### Scenario: Correcting a yield
- **GIVEN** a yield of R$ 32,17 in "Investimentos"
- **WHEN** a Partner changes it to R$ 23,17
- **THEN** "Investimentos" holds R$ 9,00 less than before

#### Scenario: Deleting
- **WHEN** a Partner deletes a Balance adjustment and confirms
- **THEN** it no longer appears in the Reserve's history, and the Reserve's balance no longer includes it

### Requirement: Reserves are archived, not deleted
A Partner SHALL be able to archive a Reserve whose balance is zero, and restore it. An archived Reserve SHALL NOT be offered for new Contributions or Withdrawals, and SHALL NOT accept them, but SHALL keep its history. Its balance SHALL stay at zero: its Starting balance and Balance adjustments SHALL NOT change until it is restored. Reserves SHALL NOT be permanently deleted. Restoring SHALL be rejected when an active Reserve has the same name.

#### Scenario: Archiving an empty Reserve
- **GIVEN** "Viagem" holds R$ 0,00
- **WHEN** a Partner archives "Viagem"
- **THEN** it no longer appears among the active Reserves, and it is listed among the archived ones

#### Scenario: Archiving a Reserve with money
- **GIVEN** "Viagem" holds R$ 50,00
- **WHEN** a Partner looks for the archive action on "Viagem"
- **THEN** it is unavailable, with an explanation that the Reserve must be empty first

#### Scenario: Archived Reserve not offered
- **GIVEN** "Viagem" is archived
- **WHEN** a Partner picks a Reserve for a new Contribution
- **THEN** "Viagem" is not among the choices

#### Scenario: Starting balance of an archived Reserve
- **GIVEN** "Viagem" is archived
- **WHEN** a Partner tries to change its Starting balance
- **THEN** the system rejects it, and "Viagem" still holds R$ 0,00

#### Scenario: Restoring
- **GIVEN** "Viagem" is archived and no active Reserve is named "Viagem"
- **WHEN** a Partner restores it
- **THEN** it is active again with its previous history

### Requirement: The Reserves page
The navigation SHALL include a "Reservas" page. It SHALL list the active Reserves, each with its chip and balance and "Guardar" and "Resgatar" actions, together with the total of their balances. Archived Reserves SHALL be listed on request. "Nova reserva" SHALL be the page's primary action. With no Reserves, the page SHALL explain what a Reserve is.

#### Scenario: Viewing Reserves
- **GIVEN** "Caixinha" holds R$ 1.000,00 and "Investimentos" holds R$ 25.000,00
- **WHEN** a Partner opens "Reservas"
- **THEN** both are listed with their balances, and the total reads R$ 26.000,00

#### Scenario: Shortcut to a Contribution
- **WHEN** a Partner chooses "Guardar" on "Caixinha"
- **THEN** the Transaction form opens as a Contribution to "Caixinha"

#### Scenario: First visit
- **GIVEN** no Reserve exists
- **WHEN** a Partner opens "Reservas"
- **THEN** the page explains what a Reserve is and offers "Nova reserva"

### Requirement: A Reserve's history
Opening a Reserve SHALL show its history, newest first: its Contributions, Withdrawals and Balance adjustments, with its Starting balance last. Each entry SHALL show the Reserve's balance after it. Entries on the same date SHALL be ordered by when they were recorded. The page SHALL offer "Ajustar saldo". Renaming, restyling, changing the Starting balance and archiving SHALL be behind a "⋯" menu.

#### Scenario: Reading the history
- **GIVEN** "Caixinha" has a Starting balance of R$ 1.000,00, a Contribution of R$ 500,00 on 05/03/2027 and a Withdrawal of R$ 200,00 on 20/03/2027
- **WHEN** a Partner opens "Caixinha"
- **THEN** it lists the Withdrawal with balance R$ 1.300,00, then the Contribution with R$ 1.500,00, then the Starting balance with R$ 1.000,00

#### Scenario: Yields and losses
- **WHEN** a Partner views a Reserve's history with a yield and a loss
- **THEN** the yield is shown as money coming in, with "+", and the loss in the normal text colour, with "−"

### Requirement: Reserves on the home page
Once at least one active Reserve exists, the home page SHALL show a Reserves card listing each active Reserve with its balance, and their total, linking to the Reserves page. With no active Reserve, the card SHALL NOT be shown.

#### Scenario: With Reserves
- **GIVEN** "Caixinha" and "Investimentos" are active
- **WHEN** a Partner opens the home page
- **THEN** it shows both with their balances and their total, linking to "Reservas"

#### Scenario: Without Reserves
- **GIVEN** no active Reserve exists
- **WHEN** a Partner opens the home page
- **THEN** no Reserves card is shown

### Requirement: Reserves need no setup
Creating Reserves SHALL NOT be part of first-time setup. A Partner SHALL be able to create a Reserve whenever an Opening balance exists.

#### Scenario: First use
- **GIVEN** no Opening balance has been set
- **WHEN** a Partner opens the home page
- **THEN** the app asks only for the Opening balance, not for Reserves
