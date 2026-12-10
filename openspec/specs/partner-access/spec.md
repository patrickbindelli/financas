# partner-access Specification

## Purpose

Controls who can use the app: exactly the two Partners, signed in with their own email and password, and nobody else, whether through the interface or directly against the data.

## Requirements

### Requirement: Only the two Partners have accounts
The system SHALL hold exactly two accounts, one for each Partner, and SHALL NOT offer public sign-up. Every account is a Partner. Accounts are created on the server during setup, never through the app.

#### Scenario: No sign-up option
- **WHEN** anyone opens the sign-in page
- **THEN** it offers sign-in only, with no way to create an account or recover a password

#### Scenario: Sign-up attempted directly against the backend
- **WHEN** a request tries to register a new account without going through the sign-in page
- **THEN** the system rejects it and no account is created

#### Scenario: Creating an account during setup
- **WHEN** whoever runs the server creates an account with an email, a password and a display name
- **THEN** that person can sign in as a Partner
- **AND** creating a third account is refused

### Requirement: Sign in with email and password
A Partner SHALL sign in with their email and password. A failed attempt caused by the credentials SHALL show the same error whether the email or the password was wrong, so the form never reveals which emails have accounts. A failure the Partner didn't cause SHALL NOT be reported as wrong credentials.

#### Scenario: Correct credentials
- **WHEN** a Partner submits their correct email and password
- **THEN** they are signed in and land on the app's home page

#### Scenario: Wrong credentials
- **WHEN** someone submits an unknown email, or a known email with the wrong password
- **THEN** the system shows "E-mail ou senha incorretos" and does not reveal which part was wrong

#### Scenario: Missing email or password
- **WHEN** someone submits the form with the email or the password empty
- **THEN** the system shows "E-mail ou senha incorretos"

#### Scenario: Too many attempts
- **WHEN** a sign-in is refused because too many attempts were made from the same address
- **THEN** the system shows "Muitas tentativas. Aguarde alguns minutos e tente novamente."

#### Scenario: Account refused for a reason that would reveal it exists
- **WHEN** someone submits the correct password for an account that can't sign in for any reason other than the credentials
- **THEN** the system shows "E-mail ou senha incorretos", the same as for wrong credentials

#### Scenario: Auth server unavailable
- **WHEN** a Partner submits their correct email and password while the credentials can't be checked, for example because the database can't be reached
- **THEN** the system shows "Algo deu errado. Tente novamente." and not "E-mail ou senha incorretos"
- **AND** the failure is logged on the server

### Requirement: Sessions persist on the device
A signed-in Partner SHALL stay signed in on that device across browser restarts until they sign out, their session is revoked, or 90 days pass without them using the app.

#### Scenario: Reopening the app on a phone
- **GIVEN** a Partner signed in on their phone yesterday and did not sign out
- **WHEN** they open the app today
- **THEN** they are taken straight into the app without signing in again

#### Scenario: Regular use keeps the session
- **GIVEN** a Partner signed in on a device 120 days ago and has used the app on it at least once a month since
- **WHEN** they open the app on that device
- **THEN** they are still signed in

#### Scenario: A long-unused session ends
- **GIVEN** a Partner has not used the app on a device for more than 90 days
- **WHEN** they open it there
- **THEN** they are sent to the sign-in page

#### Scenario: Signing out
- **WHEN** a Partner chooses "Sair"
- **THEN** their session on that device ends and they are returned to the sign-in page

### Requirement: A Partner's password is reset on the server
Whoever runs the server SHALL be able to set a new password for a Partner. Setting it SHALL end every session that Partner has, on every device. The app itself offers no way to reset a password.

#### Scenario: Resetting a forgotten password
- **WHEN** whoever runs the server sets a new password for a Partner
- **THEN** that Partner can sign in with the new password and no longer with the old one
- **AND** every device where that Partner was signed in is sent to the sign-in page on its next request

#### Scenario: Resetting the password of an unknown email
- **WHEN** whoever runs the server tries to set a password for an email that has no account
- **THEN** the system reports that no such Partner exists and changes nothing

### Requirement: Every page requires a signed-in Partner
Every page except sign-in SHALL require a signed-in Partner.

#### Scenario: Visiting a page while signed out
- **WHEN** someone who is not signed in opens any app page
- **THEN** they are sent to the sign-in page, and after signing in they are returned to the page they asked for

### Requirement: Data is protected at the source
Financial data SHALL be reachable only through the app, and the app SHALL read or write it only on behalf of a signed-in Partner. The data store SHALL NOT be reachable from outside the server it runs on.

#### Scenario: Unauthenticated data request
- **WHEN** a request that needs financial data arrives without a valid Partner session
- **THEN** it reads no data and changes nothing

#### Scenario: Data store reached from outside
- **WHEN** anyone tries to connect to the data store from outside the server
- **THEN** the connection is refused

#### Scenario: Changes are attributed to the acting Partner
- **WHEN** a signed-in Partner records a Transaction
- **THEN** that Partner is its Recorder, whatever the request claims

### Requirement: Partners have equal rights
Both Partners SHALL be able to see and change all of the household's data. No action SHALL be restricted to one of them.

#### Scenario: Both Partners see the same data
- **WHEN** one Partner adds or changes a Category
- **THEN** the other Partner sees that change the next time their page loads data
