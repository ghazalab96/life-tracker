# login Specification

## Purpose

Lets a person with an account log in on the first page with username or email
and password, and defines when a login is refused and what opens after it.

## Requirements

### Requirement: Login form (FR 1.8)
The login page SHALL show a form with the labelled fields "Username or email"
and "Password" and a "Log in" button. It SHALL keep the links to sign up and to
get a new verification link. The password field SHALL hide what is typed.

#### Scenario: Form is shown
- **WHEN** a Visitor opens the login page
- **THEN** it shows the fields "Username or email" and "Password" and a "Log in" button
- **AND** it shows the links "Sign up" and "Send a new verification link"

#### Scenario: Field left empty
- **WHEN** the Visitor selects "Log in" with one or both fields empty
- **THEN** each empty field shows "This field is required." and the person is not logged in

### Requirement: Log in with username or email (FR 1.8)
The system SHALL log a person in when the username or the email belongs to an
account and the password is right. Username and email SHALL be compared without
regard to case, and spaces around them SHALL be removed. The password SHALL be
used exactly as typed.

#### Scenario: Login with the username
- **GIVEN** a User "anna_k" with a verified email and the password "secret123"
- **WHEN** the Visitor logs in with "Anna_K" and "secret123"
- **THEN** the Visitor is logged in as "anna_k"

#### Scenario: Login with the email
- **GIVEN** a User with the verified email "anna@example.com" and the password "secret123"
- **WHEN** the Visitor logs in with " Anna@Example.com " and "secret123"
- **THEN** the Visitor is logged in to that account

#### Scenario: Password with different case
- **GIVEN** a User "anna_k" with the password "secret123"
- **WHEN** the Visitor logs in with "anna_k" and "Secret123"
- **THEN** the login is refused

### Requirement: One message for wrong login data (FR 1.9)
When the username, the email or the password is wrong, the system SHALL refuse
the login with the message "Wrong username, email or password." in every case.
The answer SHALL NOT show which part was wrong, also not through its content or
a clearly different response time.

#### Scenario: Wrong password (alternative flow 9a)
- **GIVEN** a User "anna_k" exists
- **WHEN** the Visitor logs in with "anna_k" and a wrong password
- **THEN** the login page stays open and shows "Wrong username, email or password."

#### Scenario: Unknown username or email (alternative flow 9a)
- **GIVEN** no account uses "nobody" or "nobody@example.com"
- **WHEN** the Visitor logs in with either of them
- **THEN** the login page stays open and shows "Wrong username, email or password."

#### Scenario: Form after a refused login
- **WHEN** a login is refused
- **THEN** the field "Username or email" keeps its text and the password field is empty

### Requirement: Email not verified (FR 1.7)
When the password is right but the email of the User is not verified, the system
SHALL refuse the login, show "Please verify your email first." and offer the
link "Send a new link", which opens the existing form for a new verification
link.

#### Scenario: Right password, email not verified (alternative flow 9b)
- **GIVEN** a User "anna_k" whose email is not verified
- **WHEN** the Visitor logs in with "anna_k" and the right password
- **THEN** the login is refused and the page shows "Please verify your email first." with the link "Send a new link"

#### Scenario: Follow the link
- **WHEN** the Visitor selects "Send a new link" in this message
- **THEN** the form for a new verification link opens

#### Scenario: Wrong password, email not verified
- **GIVEN** a User "anna_k" whose email is not verified
- **WHEN** the Visitor logs in with "anna_k" and a wrong password
- **THEN** the page shows only "Wrong username, email or password."

### Requirement: Banned account (FR 1.11)
When the password is right but the account is banned, the system SHALL refuse
the login and show "Your account is banned. You cannot log in." This message
SHALL come before the message about an email that is not verified.

#### Scenario: Right password, banned account (alternative flow 9c)
- **GIVEN** a banned account "anna_k"
- **WHEN** the Visitor logs in with "anna_k" and the right password
- **THEN** the login is refused and the page shows "Your account is banned. You cannot log in."

#### Scenario: Wrong password, banned account
- **GIVEN** a banned account "anna_k"
- **WHEN** the Visitor logs in with "anna_k" and a wrong password
- **THEN** the page shows only "Wrong username, email or password."

#### Scenario: Banned and not verified
- **GIVEN** a banned User "anna_k" whose email is not verified
- **WHEN** the Visitor logs in with "anna_k" and the right password
- **THEN** the page shows only "Your account is banned. You cannot log in."

### Requirement: Page after login (FR 1.10)
After a successful login the system SHALL open the home page for a User and the
Administrator area for an Administrator. In this change both are simple
placeholder pages with a heading and the username.

#### Scenario: User logs in
- **WHEN** a User logs in
- **THEN** the home page opens

#### Scenario: Administrator logs in (alternative flow 9d)
- **WHEN** an Administrator logs in on the same login page
- **THEN** the Administrator area opens

### Requirement: Login answers contain no password data (NFR-03)
No answer of the system about a login or a session SHALL contain a password or
a password hash.

#### Scenario: Successful login
- **WHEN** a login succeeds
- **THEN** the answer contains neither the password nor the password hash

### Requirement: Login page on small screens (NFR-11)
The login page with all its messages SHALL be fully usable at a width of 360 px
without horizontal scrolling.

#### Scenario: Narrow screen
- **WHEN** the login page shows an error message at a width of 360 px
- **THEN** every field, message, link and button is visible and usable without horizontal scrolling

### Requirement: Simple English texts for login (NFR-12)
All texts of the login page SHALL be in English and SHALL use simple words.
They SHALL NOT contain technical words such as "session", "token" or an error
code.

#### Scenario: Unexpected error
- **WHEN** the login fails because the server cannot be reached
- **THEN** the page shows "Something went wrong. Please try again later."
