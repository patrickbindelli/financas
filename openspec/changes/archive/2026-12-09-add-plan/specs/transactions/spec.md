# Spec Delta

## ADDED Requirements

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
