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
Amount fields SHALL treat the comma as the decimal separator and dots as thousands separators. With no comma, a single dot followed by one or two final digits SHALL be read as the decimal separator, to support phone keypads.

#### Scenario: Brazilian decimal comma
- **WHEN** a Partner types `1.234,56`
- **THEN** the amount is R$ 1.234,56

#### Scenario: Dot as thousands separator
- **WHEN** a Partner types `1.234`
- **THEN** the amount is R$ 1.234,00

#### Scenario: Phone keypad decimal dot
- **WHEN** a Partner types `12.5`
- **THEN** the amount is R$ 12,50

#### Scenario: Sub-centavo precision rejected
- **WHEN** a Partner types `10,555`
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
