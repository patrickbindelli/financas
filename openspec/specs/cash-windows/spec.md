# cash-windows Specification

## Purpose

Splits what is still pending in the Current and next Period's Plans into Cash windows between paydays, so the Partners can see which bills to pay before the next salary, how much they can spend freely until then, and when the money won't be enough.

## Requirements

### Requirement: Cash windows run between paydays
The pending Planned items of the Current Period's Plan and the next Period's Plan SHALL be split into Cash windows. A payday SHALL be a date, today or later, that is the Expected date of at least one pending Planned income in those Plans. The first window SHALL start today. Each payday after today SHALL start a new window, and each window SHALL end the day before the next one starts. The last window SHALL end on the last day of the later of the two Periods that has a Plan.

#### Scenario: Two paydays ahead
- **GIVEN** today is 12/03/2027, the Current Period is Março 2027, and the pending Planned incomes "Salário Bruno" is expected on 20/03/2027 and "Salário Ana" on 06/04/2027 (Abril 2027)
- **WHEN** a Partner views the Cash windows
- **THEN** there are three: 12/03 to 19/03, 20/03 to 05/04, and from 06/04 to 29/04/2027, the last day of Abril 2027

#### Scenario: Two incomes on the same day
- **GIVEN** today is 12/03/2027 and the pending Planned incomes "Salário Bruno" and "Bônus" are both expected on 20/03/2027
- **WHEN** a Partner views the Cash windows
- **THEN** one window starts on 20/03/2027 with both incomes

#### Scenario: Salary expected today
- **GIVEN** today is 20/03/2027 and the pending Planned income "Salário Bruno" is expected today
- **WHEN** a Partner views the Cash windows
- **THEN** it belongs to the window that starts today, and no separate window opens for it

#### Scenario: No next Plan
- **GIVEN** the Current Period is Março 2027, Abril 2027 has no Plan, and no pending Planned income is expected after today
- **WHEN** a Partner views the Cash windows
- **THEN** there is one window, from today to 30/03/2027, the last day of Março 2027

### Requirement: Which window an item falls in
A pending Planned bill SHALL fall in the window containing its Due date, and a pending Planned contribution in the window containing its Expected date. An item whose date is before today SHALL fall in the first window. An item whose date is after the last window SHALL fall in the last one. Fulfilled items SHALL NOT appear in any window. Items in earlier Periods' Plans SHALL NOT appear.

#### Scenario: Rent after payday
- **GIVEN** today is 12/03/2027, a payday on 20/03/2027, and the pending Planned bill "Aluguel" due on 22/03/2027
- **WHEN** a Partner views the Cash windows
- **THEN** "Aluguel" is in the window that starts on 20/03/2027

#### Scenario: Late bill
- **GIVEN** today is 12/03/2027 and the pending Planned bill "Internet" was due on 10/03/2027
- **WHEN** a Partner views the Cash windows
- **THEN** "Internet" is in the first window, marked "Atrasada"

#### Scenario: Already paid
- **GIVEN** the Planned bill "Luz" is fulfilled
- **WHEN** a Partner views the Cash windows
- **THEN** "Luz" is in no window

### Requirement: A Late Planned income is not counted
A pending Planned income whose Expected date is before today SHALL open no window and add no money to any window. It SHALL be listed apart from the windows as not counted, so the Partners know why the money is missing.

#### Scenario: Salary not received
- **GIVEN** today is 12/03/2027 and the pending Planned income "Salário Ana" was expected on 06/03/2027
- **WHEN** a Partner views the Cash windows
- **THEN** "Salário Ana" adds nothing to any window, and is listed as "Não recebida – não contada"

### Requirement: The money in each window
The first window SHALL start with the Expected balance, plus the pending Planned incomes expected today. Each later window SHALL start with what the previous window ended with, plus the pending Planned incomes expected on its payday. A window SHALL end with its start less the pending Planned bills and Planned contributions in it.

#### Scenario: Money carried to payday
- **GIVEN** today is 12/03/2027 with an Expected balance of R$ 3.000,00, the pending Planned bill "Internet" of R$ 120,00 due on 15/03/2027, "Salário Bruno" of R$ 4.000,00 expected on 20/03/2027, and "Aluguel" of R$ 6.500,00 due on 22/03/2027
- **WHEN** a Partner views the Cash windows
- **THEN** the first window starts with R$ 3.000,00 and ends with R$ 2.880,00, and the second starts with R$ 6.880,00 and ends with R$ 380,00

### Requirement: Free cash
A window's Free cash SHALL be the smallest amount that window or any later window ends with, and never below zero. It SHALL be shown as "Livre até dd/mm", naming the window's last day.

#### Scenario: Protecting the rent after payday
- **GIVEN** the windows of "Money carried to payday", ending with R$ 2.880,00 and R$ 380,00
- **WHEN** a Partner views the first window
- **THEN** it shows R$ 380,00 "Livre até 19/03", not R$ 2.880,00

#### Scenario: A later window short
- **GIVEN** a first window ending with R$ 1.000,00 and a second ending with -R$ 500,00
- **WHEN** a Partner views the first window
- **THEN** its Free cash is R$ 0,00

### Requirement: A short window
A window that ends below zero SHALL be short. It SHALL show how much is missing ("Faltam R$ X"), which is the amount it ends below zero. Nothing SHALL suggest paying a Planned bill early or late.

#### Scenario: Rent bigger than the money
- **GIVEN** a window that starts with R$ 6.000,00 and holds the pending Planned bill "Aluguel" of R$ 6.500,00
- **WHEN** a Partner views it
- **THEN** it shows "Faltam R$ 500,00"

### Requirement: Postponing a contribution is suggested
When a window is short and a pending Planned contribution falls in it or an earlier window, that contribution SHALL show a hint to move its Expected date to the first day of the window after the short one ("Adiar para dd/mm"). The hint SHALL change nothing by itself. When the short window is the last one, there SHALL be no hint.

#### Scenario: Caixinha before the rent
- **GIVEN** the window starting 20/03/2027 is short, the next one starts on 06/04/2027, and the pending Planned contribution to "Caixinha" is expected on 15/03/2027
- **WHEN** a Partner views the Cash windows
- **THEN** "Caixinha" shows "Adiar para 06/04", and its Expected date is unchanged

#### Scenario: Short in the last window
- **GIVEN** only the last window is short, and it holds a pending Planned contribution
- **WHEN** a Partner views the Cash windows
- **THEN** no hint is shown, and the window shows what is missing

### Requirement: Cash windows need an Opening balance and a Plan
Cash windows SHALL be shown only when an Opening balance exists and the Current or next Period's Plan has at least one pending Planned item.

#### Scenario: Everything paid
- **GIVEN** every Planned item of the Current and next Period's Plans is fulfilled
- **WHEN** a Partner opens the home page
- **THEN** no Cash window card is shown

### Requirement: Today's window on the home page
The home page SHALL show a card for the first Cash window. It SHALL list the window's bills and contributions as "Pagar até dd/mm", naming the window's last day, each offering the same quick recording as its Plan row. It SHALL show the window's Free cash, a warning naming the first later window short by more than the first window, with what it is missing, and a link to the "Por salário" view.

#### Scenario: Two bills before payday
- **GIVEN** today is 12/03/2027, the next payday is 20/03/2027, and "Internet" and "Água" are due before it
- **WHEN** a Partner opens the home page
- **THEN** the card reads "Pagar até 19/03", lists "Internet" and "Água" each with "Pagar", and shows the Free cash

#### Scenario: Nothing due before payday
- **GIVEN** no pending bill or contribution falls in the first window
- **WHEN** a Partner opens the home page
- **THEN** the card says there is nothing to pay until the window's last day, and shows the Free cash

#### Scenario: Trouble ahead
- **GIVEN** the window starting 20/03/2027 is short by R$ 500,00
- **WHEN** a Partner opens the home page
- **THEN** the card warns that R$ 500,00 is missing from 20/03

#### Scenario: Short today, not worse later
- **GIVEN** the first window is short by R$ 200,00, and no later window is short by more
- **WHEN** a Partner opens the home page
- **THEN** the card shows "Faltam R$ 200,00" once, with no warning about a later window

### Requirement: The "Por salário" view
The Current Period's Plan page SHALL offer a "Por salário" view next to the grouping by kind. It SHALL list every Cash window in order, each with its dates, its Planned incomes, its bills and contributions (with their state and quick recording), its Free cash, and when short what it is missing and any postponement hints. The Late incomes not counted SHALL be listed above the windows. Other Periods' Plan pages SHALL NOT offer the view.

#### Scenario: Opening the view
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner chooses "Por salário" on Março 2027's Plan page
- **THEN** every Cash window up to the end of Abril 2027 is listed, starting with today's

#### Scenario: Paying from a window
- **GIVEN** "Internet" is in the first window of the "Por salário" view
- **WHEN** a Partner chooses "Pagar" on it and confirms
- **THEN** the Expense is recorded and linked, and "Internet" leaves the window

#### Scenario: No Plan yet for the Current Period
- **GIVEN** Março 2027 has no Plan and Abril 2027's Plan has a pending item
- **WHEN** a Partner chooses "Por salário"
- **THEN** the prompt to start Março 2027's Plan (or copy the previous one) is shown above the Cash windows

#### Scenario: The next Period's page
- **GIVEN** the Current Period is Março 2027
- **WHEN** a Partner views Abril 2027's Plan page
- **THEN** no "Por salário" view is offered
