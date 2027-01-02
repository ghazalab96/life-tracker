# Spec Delta

## MODIFIED Requirements

### Requirement: Registration form fields (FR 1.1)
The registration form SHALL ask for username, email, password and password
confirmation. Every field SHALL be required and SHALL have a visible label. The
password fields SHALL hide what is typed at first. Each SHALL have its own button
that shows or hides the password.

#### Scenario: Form shows all fields
- **WHEN** the registration form is shown
- **THEN** it has labelled fields "Username", "Email", "Password" and "Confirm password" and a "Sign up" button

#### Scenario: Required field left empty
- **WHEN** the Visitor submits the form with any field empty
- **THEN** that field shows "This field is required." and no account is created

#### Scenario: Show one password
- **GIVEN** the Visitor typed a password and its confirmation
- **WHEN** the Visitor selects "Show password"
- **THEN** the password is readable, the confirmation stays hidden and nothing is sent
