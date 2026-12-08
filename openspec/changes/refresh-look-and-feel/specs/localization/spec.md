# Spec Delta

## MODIFIED Requirements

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

