# Spec Delta

## MODIFIED Requirements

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
