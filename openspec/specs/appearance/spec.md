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
