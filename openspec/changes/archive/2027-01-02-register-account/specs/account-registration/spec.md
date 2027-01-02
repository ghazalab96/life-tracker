# Spec Delta

## Purpose

Lets a Visitor create a User account with a username, an email address and a
password, and defines which input is accepted and how account data is stored.

## ADDED Requirements

### Requirement: Login page offers sign up (FR 1.1)
The first page of the application SHALL be the login page, and it SHALL offer a
"Sign up" link that opens the registration form. Logging in is not part of this
change; the login page only has to show the link.

#### Scenario: Visitor opens the application
- **WHEN** a Visitor opens the application root URL
- **THEN** the login page is shown with a "Sign up" link

#### Scenario: Visitor follows sign up
- **WHEN** the Visitor selects "Sign up" on the login page
- **THEN** the registration form is shown

### Requirement: Registration form fields (FR 1.1)
The registration form SHALL ask for username, email, password and password
confirmation. Every field SHALL be required and SHALL have a visible label. The
password fields SHALL hide what is typed.

#### Scenario: Form shows all fields
- **WHEN** the registration form is shown
- **THEN** it has labelled fields "Username", "Email", "Password" and "Confirm password" and a "Sign up" button

#### Scenario: Required field left empty
- **WHEN** the Visitor submits the form with any field empty
- **THEN** that field shows "This field is required." and no account is created

### Requirement: Successful registration (FR 1.1)
When every check passes, the system SHALL create one account with role User and
email not verified, and SHALL tell the Visitor to check their email for the
verification link.

#### Scenario: Valid registration
- **WHEN** a Visitor submits username "anna_k", email "anna@example.com", password "secret123" and the same confirmation, and neither username nor email is in use
- **THEN** a User account with username "anna_k" and email "anna@example.com" exists with email not verified
- **AND** the Visitor sees a page telling them that a verification link was sent to "anna@example.com"

### Requirement: Username format (FR 1.1)
A username SHALL be 3 to 30 characters long and SHALL contain only letters a-z
or A-Z, digits, underscore "_" and hyphen "-". Leading and trailing spaces SHALL
be removed before checking. Otherwise no account is created.

#### Scenario: Username too short
- **WHEN** a Visitor submits the username "ab"
- **THEN** the form shows "Username must be 3 to 30 characters: letters, digits, _ or -." and no account is created

#### Scenario: Username with forbidden characters
- **WHEN** a Visitor submits the username "anna k!"
- **THEN** the form shows "Username must be 3 to 30 characters: letters, digits, _ or -." and no account is created

### Requirement: Email format (FR 1.1)
The email SHALL be a syntactically valid email address of at most 254
characters. Leading and trailing spaces SHALL be removed, and the address SHALL
be stored in lowercase.

#### Scenario: Invalid email
- **WHEN** a Visitor submits the email "anna.example.com"
- **THEN** the form shows "Enter a valid email address." and no account is created

#### Scenario: Email is stored in lowercase
- **WHEN** a Visitor registers successfully with the email " Anna@Example.COM "
- **THEN** the account's email is "anna@example.com"

### Requirement: Username and email are unused (FR 1.2)
The system SHALL refuse a registration whose username or email is already used
by any account, comparing without regard to case. Accounts whose email was never
verified SHALL count as using their username and email.

#### Scenario: Username already in use (alternative flow 5a)
- **GIVEN** an account with username "Anna_K" exists
- **WHEN** a Visitor registers with username "anna_k"
- **THEN** the form shows "This username is already in use." and no account is created

#### Scenario: Email already in use (alternative flow 5a)
- **GIVEN** an account with email "anna@example.com" exists
- **WHEN** a Visitor registers with email "ANNA@example.com"
- **THEN** the form shows "This email is already in use." and no account is created

#### Scenario: Email of an unverified account
- **GIVEN** an account with email "anna@example.com" exists whose email was never verified
- **WHEN** a Visitor registers with email "anna@example.com"
- **THEN** the form shows "This email is already in use." and no account is created

#### Scenario: Two registrations at the same time
- **WHEN** two Visitors submit registrations with the same username at the same moment
- **THEN** at most one account is created and the other Visitor sees "This username is already in use."

### Requirement: Passwords are equal (FR 1.2)
The system SHALL refuse a registration whose password and password confirmation
differ.

#### Scenario: Passwords differ (alternative flow 5a)
- **WHEN** a Visitor submits password "secret123" and confirmation "secret124"
- **THEN** the form shows "Passwords do not match." and no account is created

### Requirement: Password rule (FR 1.3)
A password SHALL have at least 8 characters, at least one letter and at least
one digit. Any other characters SHALL be allowed. Passwords SHALL be used
exactly as typed, without removing spaces.

#### Scenario: Password too short (alternative flow 5a)
- **WHEN** a Visitor submits the password "abc1234"
- **THEN** the form shows "Password must have at least 8 characters, a letter and a digit." and no account is created

#### Scenario: Password without digit (alternative flow 5a)
- **WHEN** a Visitor submits the password "abcdefgh"
- **THEN** the form shows "Password must have at least 8 characters, a letter and a digit." and no account is created

#### Scenario: Password without letter (alternative flow 5a)
- **WHEN** a Visitor submits the password "12345678"
- **THEN** the form shows "Password must have at least 8 characters, a letter and a digit." and no account is created

#### Scenario: Password with special characters
- **WHEN** a Visitor submits the password "pä$$ w0rd" and the same confirmation, with all other input valid
- **THEN** the account is created

### Requirement: Administrator email is refused (FR 1.4)
The system SHALL refuse a registration whose email belongs to an Administrator
account, comparing without regard to case. The message SHALL be the same as for
any used email, so the form does not reveal that an Administrator account exists.

#### Scenario: Email of an Administrator (alternative flow 5a)
- **GIVEN** an Administrator account with email "admin@example.com" exists
- **WHEN** a Visitor registers with email "Admin@example.com"
- **THEN** the form shows "This email is already in use." and no account is created

### Requirement: All errors are reported together (FR 1.2)
When a registration is refused, the system SHALL report every broken rule at
once, each next to its field, and SHALL keep the entered username and email in
the form. The password fields SHALL be emptied.

#### Scenario: Several errors at once
- **GIVEN** an account with username "anna_k" exists
- **WHEN** a Visitor submits username "anna_k", email "anna.example.com" and password "short"
- **THEN** the form shows the username, email and password errors together
- **AND** the username and email fields still hold "anna_k" and "anna.example.com"

### Requirement: The server enforces the rules (FR 1.2, FR 1.3, FR 1.4)
The server SHALL check every registration rule itself, whatever the client
checked, and SHALL answer a refused registration with an error that names each
broken rule per field.

#### Scenario: Request that skips the form
- **WHEN** a registration request with the password "abc" is sent directly to the server
- **THEN** the server refuses it, names the password rule as broken and creates no account

### Requirement: Passwords stored only as salted hashes (NFR-03)
The system SHALL store a password only as a salted hash produced by a slow
password hashing function, with a separate random salt per password. The
password SHALL never be stored or logged in plain text, and SHALL never be
returned in any response.

#### Scenario: Stored password is a hash
- **WHEN** an account is registered with the password "secret123"
- **THEN** the stored account contains no field equal to "secret123"
- **AND** checking "secret123" against the stored hash succeeds and checking "secret124" fails

#### Scenario: Same password, different hashes
- **WHEN** two accounts are registered with the same password
- **THEN** their stored password hashes differ

#### Scenario: Response contains no password data
- **WHEN** a registration succeeds
- **THEN** the response contains neither the password nor the password hash

### Requirement: Only necessary personal data is stored (NFR-07)
For an account the system SHALL store username, email and password hash as
personal data and nothing more. The password confirmation SHALL NOT be stored.

#### Scenario: Stored account data
- **WHEN** an account is registered
- **THEN** the only personal data stored for it are username, email and password hash

### Requirement: Registration pages are usable on small screens (NFR-11)
The login page and the registration form SHALL be fully usable at a viewport
width of 360 px without horizontal scrolling.

#### Scenario: Narrow screen
- **WHEN** the registration form is shown at a width of 360 px
- **THEN** every field, message and button is visible and usable without horizontal scrolling

### Requirement: Registration pages are in English (NFR-12)
All text on the login page and the registration form, including error messages,
SHALL be in English.

#### Scenario: English text
- **WHEN** any registration error is shown
- **THEN** its text is in English
