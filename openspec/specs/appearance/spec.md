# appearance Specification

## Purpose

Lets each Partner see the app in light or dark colours: by default it matches the device's own setting, and a Partner can override that choice per device.

## Requirements

### Requirement: Theme follows the device by default
When no theme has been chosen on a device, every page SHALL use dark colours if the device prefers a dark appearance and light colours otherwise.

#### Scenario: Device set to dark
- **GIVEN** no theme has been chosen on this device
- **WHEN** a page is opened on a device that prefers a dark appearance
- **THEN** the page shows dark colours

#### Scenario: Device set to light
- **GIVEN** no theme has been chosen on this device
- **WHEN** a page is opened on a device that prefers a light appearance
- **THEN** the page shows light colours

### Requirement: Partner can choose a theme
A control labelled "Tema" SHALL offer three options: "Claro" (always light), "Escuro" (always dark) and "Sistema" (follow the device). Choosing one SHALL apply it at once, without a page reload, and the control SHALL mark the option currently in effect.

#### Scenario: Choosing Escuro on a light device
- **WHEN** a Partner on a device that prefers light opens "Tema" and chooses "Escuro"
- **THEN** the page switches to dark colours without reloading
- **AND** "Escuro" is marked as the current option

#### Scenario: Back to Sistema
- **GIVEN** a Partner has chosen "Escuro" on a device that prefers light
- **WHEN** they choose "Sistema"
- **THEN** the page shows light colours

### Requirement: Theme control is reachable on every app page
The "Tema" control SHALL be available on every signed-in page and every signed-out page (sign-in and password recovery), on both phone and desktop layouts. The page shown for an address that doesn't exist is not required to offer it.

#### Scenario: Signed-in page on a phone
- **WHEN** a signed-in Partner views any page on a phone
- **THEN** the "Tema" control is visible without opening any menu

#### Scenario: Sign-in page
- **WHEN** someone opens the sign-in page without being signed in
- **THEN** the "Tema" control is visible

### Requirement: Theme choice is kept per device
A chosen theme SHALL be remembered on the device where it was chosen, across reloads, new visits and signing out and in. It SHALL NOT change the theme on any other device.

#### Scenario: Reload keeps the choice
- **GIVEN** a Partner chose "Escuro"
- **WHEN** they reload the page
- **THEN** the page shows dark colours and "Escuro" is marked as current

#### Scenario: Sign-out keeps the choice
- **GIVEN** a Partner chose "Escuro"
- **WHEN** they sign out
- **THEN** the sign-in page shows dark colours

### Requirement: Pages load in their final theme
A page SHALL be shown in the theme in effect from the first paint. It SHALL NOT flash the other theme while loading.

#### Scenario: Dark choice on a light device
- **GIVEN** a Partner chose "Escuro" on a device that prefers light
- **WHEN** they open any page
- **THEN** the page never paints light colours before dark ones

### Requirement: Browser bar matches the device appearance
On browsers that colour their own interface from the page, that colour SHALL match the app's background for the device's light/dark setting. When a Partner's chosen theme differs from the device setting, the browser bar MAY not match the page.

#### Scenario: Phone set to dark
- **WHEN** a page is opened on a phone that prefers a dark appearance
- **THEN** the page declares a dark browser-bar colour equal to the dark background

### Requirement: One accent colour
Primary actions, the current navigation item and keyboard focus SHALL use a single indigo accent colour, in both light and dark themes. Other interface elements SHALL use neutral colours, apart from Category colours, Partner avatars and amount colours.

#### Scenario: Primary action
- **WHEN** a Partner views a form's save button or the "Adicionar" action
- **THEN** it is shown in the accent colour

#### Scenario: Current page
- **WHEN** a Partner is on the Transactions page
- **THEN** "Transações" is marked in the navigation with the accent colour

### Requirement: Amount colours carry meaning
A listed Income SHALL be shown in green with a "+". A listed Expense SHALL be shown in the normal text colour. A listed refund SHALL be shown in green with a "+". Red SHALL be used for an amount only when it is a Shortfall or a negative Expected balance.

#### Scenario: Income and Expense side by side
- **WHEN** a Partner views a day with an Income of R$ 8.000,00 and an Expense of R$ 45,90
- **THEN** the Income reads + R$ 8.000,00 in green and the Expense reads R$ 45,90 in the normal text colour

#### Scenario: Shortfall
- **GIVEN** a Period whose Leftover is -R$ 150,00
- **WHEN** a Partner views its totals
- **THEN** the Leftover is shown in red

### Requirement: Refund entry is shown as it is typed
Where an Expense amount is entered, turning "Estorno" on SHALL show the amount in red with a "−" before it for as long as "Estorno" is on.

#### Scenario: Turning Estorno on
- **GIVEN** a Partner has typed R$ 52,00 for an Expense
- **WHEN** they turn "Estorno" on
- **THEN** the field shows − R$ 52,00 in red

#### Scenario: Turning Estorno off
- **GIVEN** "Estorno" is on and the field shows − R$ 52,00 in red
- **WHEN** the Partner turns "Estorno" off
- **THEN** the field shows R$ 52,00 in the normal colour

### Requirement: Each Partner has an avatar colour
Each Partner SHALL have an avatar, showing their initial in a colour of their own that is assigned automatically, is the same on every device, and differs from the other Partner's, the accent, green and red. The couple ("Casal") SHALL be shown as both Partners' avatars overlapping.

#### Scenario: Both phones agree
- **WHEN** Ana and Bruno each view an Expense whose Spender is Ana
- **THEN** both see Ana's avatar in the same colour

#### Scenario: Couple
- **WHEN** a Partner views an Expense whose Spender is "Casal"
- **THEN** it shows Ana's and Bruno's avatars overlapping
