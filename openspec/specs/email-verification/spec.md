# email-verification Specification

## Purpose

Confirms that the owner of a new User account controls its email address,
through a time-limited, single-use link sent by email, and lets the owner ask
for a new link.

## Requirements

### Requirement: Verification email after registration (FR 1.5)
After an accepted registration the system SHALL send one email to the new
account's address through the Email Service. The email SHALL be in English and
SHALL contain a link that opens the application's verification page with a
verification token.

#### Scenario: Email is sent
- **WHEN** a Visitor registers successfully with the email "anna@example.com"
- **THEN** one email with the subject "Verify your email for life tracker" is sent to "anna@example.com"
- **AND** its body contains a link to the verification page that carries a token

### Requirement: Verification tokens are unguessable (FR 1.5)
Each verification token SHALL be generated from a cryptographically secure
random source with at least 128 bits of randomness, and SHALL belong to exactly
one account.

#### Scenario: Tokens differ
- **WHEN** two verification links are created
- **THEN** their tokens differ

### Requirement: Opening a valid link verifies the email (FR 1.5)
When a Visitor opens a verification link whose token is valid, the system SHALL
mark the account's email as verified, mark the token as used, and show a
success message with a link to the login page. Opening the link SHALL NOT log
the Visitor in.

#### Scenario: Valid link
- **GIVEN** a User registered and received a verification link less than 24 hours ago
- **WHEN** the Visitor opens the link
- **THEN** the account's email is verified
- **AND** the page shows "Your email is verified. You can now log in." with a link to the login page

### Requirement: A link is valid for 24 hours (FR 1.6)
A verification token SHALL be valid for 24 hours after it was created. After
that the system SHALL refuse it and leave the email unverified.

#### Scenario: Link older than 24 hours (alternative flow 7a)
- **GIVEN** a verification link was created 24 hours and 1 minute ago
- **WHEN** the Visitor opens it
- **THEN** the email stays unverified
- **AND** the page shows "This link has expired or was already used." and offers "Send a new link"

#### Scenario: Link just under 24 hours old
- **GIVEN** a verification link was created 23 hours and 59 minutes ago
- **WHEN** the Visitor opens it
- **THEN** the account's email is verified

### Requirement: A link works only once (FR 1.5)
A verification token SHALL be usable only once. A used token, and a token that
does not exist, SHALL be refused with the same message as an expired one.

#### Scenario: Link already used (alternative flow 7a)
- **GIVEN** a verification link was already used to verify the email
- **WHEN** the Visitor opens it again
- **THEN** the page shows "This link has expired or was already used." and offers "Send a new link"

#### Scenario: Unknown or damaged link
- **WHEN** the Visitor opens the verification page with a token that does not exist
- **THEN** the page shows "This link has expired or was already used." and offers "Send a new link"

### Requirement: Request a new verification link (FR 1.6)
The system SHALL offer a "Send a new link" form that asks for an email address.
When the address belongs to a User whose email is not verified, the system SHALL
send a new verification email with a new token valid for 24 hours.

#### Scenario: New link for an unverified account
- **GIVEN** a User with email "anna@example.com" exists whose email is not verified
- **WHEN** a Visitor requests a new link for "Anna@example.com"
- **THEN** a new verification email is sent to "anna@example.com"
- **AND** the page shows "If an unverified account uses this email, we sent a new link to it."

#### Scenario: Form reachable from the login page and from error pages
- **WHEN** the Visitor is on the login page, on the page for a refused link, or on the page after a failed email
- **THEN** a "Send a new link" action leads to the form

### Requirement: A new link replaces older links (FR 1.6)
When the system creates a new verification token for an account, every earlier
unused verification token of that account SHALL stop being valid.

#### Scenario: Old link after a new one was requested
- **GIVEN** a User received a verification link and then requested a new one
- **WHEN** the Visitor opens the first link
- **THEN** the page shows "This link has expired or was already used."
- **AND** opening the second link verifies the email

### Requirement: Resend answers do not reveal accounts (FR 1.6)
For an email that is unknown, already verified or belongs to an Administrator,
the system SHALL send no email and SHALL show the same message as for an
unverified account.

#### Scenario: Unknown email
- **WHEN** a Visitor requests a new link for "nobody@example.com" and no account uses it
- **THEN** no email is sent
- **AND** the page shows "If an unverified account uses this email, we sent a new link to it."

#### Scenario: Already verified email
- **GIVEN** a User with email "anna@example.com" whose email is verified
- **WHEN** a Visitor requests a new link for "anna@example.com"
- **THEN** no email is sent and the page shows the same message

### Requirement: One retry when the email cannot be sent (NFR-13)
When sending a verification email fails, the system SHALL try once more. If the
second attempt also fails, the system SHALL show "We could not send the
verification email. Please try again later." and offer "Send a new link". A
registration SHALL still be kept when its email fails.

#### Scenario: First attempt fails, retry succeeds
- **GIVEN** the Email Service fails once and then works
- **WHEN** a Visitor registers successfully
- **THEN** exactly one verification email is delivered
- **AND** the Visitor sees the normal "check your email" page

#### Scenario: Both attempts fail during registration (alternative flow 5b)
- **GIVEN** the Email Service fails on every attempt
- **WHEN** a Visitor registers successfully
- **THEN** the Email Service was tried exactly twice
- **AND** the account exists with email not verified
- **AND** the page shows "We could not send the verification email. Please try again later." and offers "Send a new link"

#### Scenario: Both attempts fail for a new link
- **GIVEN** the Email Service fails on every attempt and a User with an unverified email "anna@example.com" exists
- **WHEN** a Visitor requests a new link for "anna@example.com"
- **THEN** the page shows "We could not send the verification email. Please try again later."

### Requirement: Verification pages are usable on small screens (NFR-11)
The verification page and the "Send a new link" form SHALL be fully usable at a
viewport width of 360 px without horizontal scrolling.

#### Scenario: Narrow screen
- **WHEN** the "Send a new link" form is shown at a width of 360 px
- **THEN** the field, messages and button are visible and usable without horizontal scrolling

### Requirement: Verification pages and email are in English (NFR-12)
All text on the verification page, on the "Send a new link" form and in the
verification email SHALL be in English.

#### Scenario: English email
- **WHEN** a verification email is sent
- **THEN** its subject and body are in English
