# Spec Delta

## ADDED Requirements

### Requirement: A Period's spending by Category
A Period's spending in a Category SHALL be the sum of that Period's Expenses in it, counting refunds as negative Expenses. Spending by Category SHALL list each Category with Expenses in the Period, largest spending first, with its chip, its amount and a bar proportional to the largest amount. A Category whose spending is zero or negative SHALL be listed last, with no bar.

#### Scenario: Ordering
- **GIVEN** a Period with R$ 900,00 in "Mercado", R$ 2.450,00 in "Cartão de crédito" and R$ 120,00 in "Farmácia"
- **WHEN** a Partner views its spending by Category
- **THEN** it lists "Cartão de crédito", "Mercado", "Farmácia" in that order, with "Cartão de crédito" having the full-length bar

#### Scenario: Refund larger than the spending
- **GIVEN** a Period whose only "Lazer" Expense is a refund of R$ 200,00
- **WHEN** a Partner views its spending by Category
- **THEN** "Lazer" is listed last at -R$ 200,00 with no bar

#### Scenario: Category with no Expenses
- **GIVEN** a Period with no "Educação" Expenses
- **WHEN** a Partner views its spending by Category
- **THEN** "Educação" is not listed

### Requirement: Spending by Category on the Transactions page
The Transactions page SHALL show the Period's spending by Category with its totals, showing the five largest Categories and revealing the rest on request. Filtering the list SHALL NOT change it.

#### Scenario: More than five Categories
- **GIVEN** a Period with Expenses in eight Categories
- **WHEN** a Partner views it on the Transactions page and asks to see all Categories
- **THEN** the five largest are shown first, and all eight are shown after asking
