# partner-access Specification

## Purpose

Controls who can use the app: exactly the two Partners, signed in with their own email and password, and nobody else, whether through the interface or directly against the data.

## Requirements

### Requirement: Only the two Partners have accounts
The system SHALL hold exactly two Partner accounts and SHALL NOT offer public sign-up. Accounts are created outside the app during setup.

#### Scenario: No sign-up option
- **WHEN** anyone opens the sign-in page
- **THEN** it offers sign-in and password recovery only, and no way to create an account

#### Scenario: Sign-up attempted directly against the backend
- **WHEN** a request tries to register a new account without going through the app
- **THEN** the system rejects it and no account is created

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

#### Scenario: Account refused for a reason that would reveal it exists
- **WHEN** someone submits the correct password for an account the auth server refuses for another reason, such as an unconfirmed email
- **THEN** the system shows "E-mail ou senha incorretos", the same as for wrong credentials

#### Scenario: Too many attempts
- **WHEN** the auth server refuses a sign-in because too many attempts were made
- **THEN** the system shows "Muitas tentativas. Aguarde alguns minutos e tente novamente."

#### Scenario: Auth server unavailable
- **WHEN** a Partner submits their correct email and password while the auth server can't be reached or answers with a server error
- **THEN** the system shows "Algo deu errado. Tente novamente." and not "E-mail ou senha incorretos"
- **AND** the failure is logged on the server

### Requirement: Sessions persist on the device
A signed-in Partner SHALL stay signed in on that device across browser restarts until they sign out or the session is revoked.

#### Scenario: Reopening the app on a phone
- **GIVEN** a Partner signed in on their phone yesterday and did not sign out
- **WHEN** they open the app today
- **THEN** they are taken straight into the app without signing in again

#### Scenario: Signing out
- **WHEN** a Partner chooses "Sair"
- **THEN** their session on that device ends and they are returned to the sign-in page

### Requirement: Password recovery
A Partner SHALL be able to reset a forgotten password through a link sent to their email.

#### Scenario: Requesting a reset
- **WHEN** someone requests a password reset for any email address
- **THEN** the system confirms that a link was sent if the account exists, without revealing whether it does
- **AND** the Partner with that email receives a link that lets them set a new password

### Requirement: Every page requires a signed-in Partner
Every page except sign-in and password recovery SHALL require a signed-in Partner.

#### Scenario: Visiting a page while signed out
- **WHEN** someone who is not signed in opens any app page
- **THEN** they are sent to the sign-in page, and after signing in they are returned to the page they asked for

### Requirement: Data is protected at the source
Financial data SHALL be readable and writable only by a signed-in Partner, enforced by the data store itself and not only by the interface.

#### Scenario: Unauthenticated data request
- **WHEN** a request to the data store arrives without a valid Partner session
- **THEN** it reads no rows and changes nothing

### Requirement: Partners have equal rights
Both Partners SHALL be able to see and change all of the household's data. No action SHALL be restricted to one of them.

#### Scenario: Both Partners see the same data
- **WHEN** one Partner adds or changes a Category
- **THEN** the other Partner sees that change the next time their page loads data
