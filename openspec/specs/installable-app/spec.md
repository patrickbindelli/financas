# installable-app Specification

## Purpose

Lets a Partner install the app on their phone's home screen so recording a Transaction takes one tap to start.

## Requirements

### Requirement: The app can be installed
The app SHALL be installable from a phone's browser as "Finanças", with its own icon, and SHALL run full screen without the browser's address bar.

#### Scenario: Installing on Android
- **WHEN** a Partner opens the app in Chrome on Android
- **THEN** the browser offers to install it, and the installed app is named "Finanças"

#### Scenario: Adding on iPhone
- **WHEN** a Partner adds the app to the home screen from Safari
- **THEN** it gets the app's icon and opens without Safari's address bar

### Requirement: The installed app opens on quick-add
Launching the installed app SHALL open quick-add, or the sign-in page first when the Partner is signed out.

#### Scenario: Launching while signed in
- **WHEN** a signed-in Partner launches the installed app
- **THEN** quick-add is open with the amount ready for typing

#### Scenario: Launching while signed out
- **WHEN** a signed-out Partner launches the installed app
- **THEN** the sign-in page opens, and quick-add opens after signing in

### Requirement: The app needs a connection
The app SHALL NOT offer entering Transactions offline. When there is no connection, saving SHALL fail with a pt-BR message and keep what was typed.

#### Scenario: Saving without a connection
- **WHEN** a Partner saves in quick-add with no connection
- **THEN** the app says it could not save because there is no connection, and the typed values stay in the form
