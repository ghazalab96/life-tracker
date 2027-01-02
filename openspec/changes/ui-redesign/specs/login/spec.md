# Spec Delta

## ADDED Requirements

### Requirement: Cursor in the first field (FR 1.8)
When the login page opens, the field "Username or email" SHALL have the focus. The
Enter key SHALL send the form from both fields.

#### Scenario: Log in only with the keyboard
- **GIVEN** the login page has just opened
- **WHEN** the Visitor types the username, presses Tab, types the password and presses Enter
- **THEN** the Visitor is logged in

#### Scenario: Browser filled in the data
- **GIVEN** the browser filled in username and password when the login page opened
- **WHEN** the Visitor presses Enter
- **THEN** the Visitor is logged in

### Requirement: Show or hide the password (FR 1.8)
Every password field SHALL hide the password at first and SHALL have a button that
shows it and hides it again. The button SHALL work with the keyboard, SHALL have a
name for screen readers and SHALL NOT send the form. When the form is sent, the
password SHALL be hidden again.

#### Scenario: Show and hide
- **GIVEN** a Visitor typed a password on the login page
- **WHEN** the Visitor selects "Show password" and then "Hide password"
- **THEN** the password is readable after the first step and hidden after the second, and the text has not changed

#### Scenario: Send while it is readable
- **GIVEN** the password is readable
- **WHEN** the Visitor selects "Log in"
- **THEN** the field hides the password before the answer comes

## MODIFIED Requirements

### Requirement: Login form (FR 1.8)
The login page SHALL show a form with the labelled fields "Username or email"
and "Password" and a "Log in" button. It SHALL keep the links to sign up and to
get a new verification link. The password field SHALL hide what is typed until the
person chooses to show it.

#### Scenario: Form is shown
- **WHEN** a Visitor opens the login page
- **THEN** it shows the fields "Username or email" and "Password" and a "Log in" button
- **AND** it shows the links "Sign up" and "Send a new verification link"

#### Scenario: Field left empty
- **WHEN** the Visitor selects "Log in" with one or both fields empty
- **THEN** each empty field shows "This field is required." and the person is not logged in

### Requirement: Page after login (FR 1.10)
After a successful login the system SHALL open the home page for a User, which is
the Overview, and the Administrator area for an Administrator. The Administrator
area is still a simple placeholder page with a heading and the username.

#### Scenario: User logs in
- **WHEN** a User logs in
- **THEN** the Overview opens

#### Scenario: Administrator logs in (alternative flow 9d)
- **WHEN** an Administrator logs in on the same login page
- **THEN** the Administrator area opens
