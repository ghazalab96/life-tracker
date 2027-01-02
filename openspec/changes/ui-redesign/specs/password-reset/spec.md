# Spec Delta

## MODIFIED Requirements

### Requirement: Form for the new password (FR 1.16)
For a valid link the page SHALL show the labelled fields "New password" and
"Confirm new password" and the button "Save password". The fields SHALL hide
what is typed at first. Each SHALL have its own button that shows or hides the
password.

#### Scenario: Form is shown (alternative flow 8a)
- **WHEN** a person opens a valid link
- **THEN** the page shows both fields and the button "Save password"

#### Scenario: Field left empty
- **WHEN** the person selects "Save password" with one or both fields empty
- **THEN** each empty field shows "This field is required." and the password stays the same

#### Scenario: Show the new password
- **GIVEN** a person typed a new password
- **WHEN** the person selects "Show new password"
- **THEN** the new password is readable, the confirmation stays hidden and nothing is saved
