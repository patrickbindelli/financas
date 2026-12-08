# localization Specification

## Purpose

Makes the app read and behave the Brazilian way: interface text in pt-BR, BRL amounts written and typed as Brazilians write them, and dates and "today" based on Brazilian time.

## Requirements

### Requirement: Interface in Brazilian Portuguese
All interface text SHALL be in pt-BR, including labels, buttons, messages and errors.

#### Scenario: Validation message language
- **WHEN** a form rejects an input
- **THEN** the error message is written in pt-BR

### Requirement: Amounts are BRL with centavo precision
Every amount SHALL be a BRL value exact to the centavo. Amounts SHALL be stored and calculated without rounding error.

#### Scenario: Summing centavos
- **WHEN** amounts of R$ 0,10 and R$ 0,20 are added together
- **THEN** the result is exactly R$ 0,30

### Requirement: Amounts are displayed in Brazilian format
Amounts SHALL be shown with the `R$` symbol, a dot as the thousands separator, a comma as the decimal separator and always two decimal places.

#### Scenario: Large amount
- **WHEN** the amount 1234567.5 is displayed
- **THEN** it reads `R$ 1.234.567,50`

#### Scenario: Negative amount
- **WHEN** the amount -42 is displayed
- **THEN** it reads `-R$ 42,00`

### Requirement: Amount entry accepts Brazilian input
Amount fields SHALL take digits only while typing, filling the amount from the right as on a bank app: each digit shifts the amount one place left in centavos, and deleting removes the last digit. The field SHALL always show the amount formatted in BRL. Pasted text SHALL be read the Brazilian way: comma as decimal separator, dots as thousands separators, and with no comma a single dot followed by one or two final digits read as the decimal separator.

#### Scenario: Typing digits
- **WHEN** a Partner types `8`, `0`, `0` into an empty amount field
- **THEN** the field shows R$ 0,08, then R$ 0,80, then R$ 8,00

#### Scenario: Deleting a digit
- **GIVEN** the field shows R$ 8,00
- **WHEN** a Partner deletes once
- **THEN** the field shows R$ 0,80

#### Scenario: Non-digit keys ignored
- **WHEN** a Partner types `1`, `,`, `5` into an empty amount field
- **THEN** the field shows R$ 0,15

#### Scenario: Brazilian decimal comma
- **WHEN** a Partner pastes `1.234,56` into an amount field
- **THEN** the amount is R$ 1.234,56

#### Scenario: Dot as thousands separator
- **WHEN** a Partner pastes `1.234`
- **THEN** the amount is R$ 1.234,00

#### Scenario: Phone keypad decimal dot
- **WHEN** a Partner pastes `12.5`
- **THEN** the amount is R$ 12,50

#### Scenario: Sub-centavo precision rejected
- **WHEN** a Partner pastes `10,555`
- **THEN** the field shows an error and the amount is not accepted

### Requirement: Dates use Brazilian format and time
Dates SHALL be shown and typed as `dd/mm/aaaa`. "Today" SHALL be determined in the America/Sao_Paulo time zone, whatever the device's time zone.

#### Scenario: Date display
- **WHEN** the date 31 December 2026 is displayed
- **THEN** it reads `31/12/2026`

#### Scenario: Late evening
- **GIVEN** it is 22:30 on 31/12/2026 in São Paulo, which is already 01/01/2027 in UTC
- **WHEN** the app needs today's date
- **THEN** it uses 31/12/2026
