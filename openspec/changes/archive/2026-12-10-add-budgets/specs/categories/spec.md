# Spec Delta

## ADDED Requirements

### Requirement: A budgeted Category stays Variable and active
While the Current Period or the next Period has a Budget for a Category, changing that Category to Fixed, or archiving it, SHALL be refused with a message asking to delete those Budgets first. Budgets of earlier Periods SHALL NOT prevent either change.

#### Scenario: Changing Kind
- **GIVEN** the Current Period is Março 2027 and it has a Budget for "Feira"
- **WHEN** a Partner changes "Feira" to Fixed
- **THEN** the system rejects it and asks for the Budget to be deleted first

#### Scenario: Archiving
- **GIVEN** the Current Period is Março 2027 and Abril 2027 has a Budget for "Feira"
- **WHEN** a Partner archives "Feira"
- **THEN** the system rejects it and asks for the Budget to be deleted first

#### Scenario: Only past Budgets
- **GIVEN** the Current Period is Março 2027 and only Fevereiro 2027 has a Budget for "Feira"
- **WHEN** a Partner archives "Feira"
- **THEN** it is archived, and Fevereiro 2027's Budget still shows it
