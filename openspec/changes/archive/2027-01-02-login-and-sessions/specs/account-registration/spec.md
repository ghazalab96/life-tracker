# Spec Delta

## MODIFIED Requirements

### Requirement: Login page offers sign up (FR 1.1)
The first page of the application SHALL be the login page, and it SHALL offer a
"Sign up" link that opens the registration form.

#### Scenario: Visitor opens the application
- **WHEN** a Visitor opens the application root URL
- **THEN** the login page is shown with a "Sign up" link

#### Scenario: Visitor follows sign up
- **WHEN** the Visitor selects "Sign up" on the login page
- **THEN** the registration form is shown
