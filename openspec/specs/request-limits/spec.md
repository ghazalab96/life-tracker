# request-limits Specification

## Purpose

Limits how often one IP address can log in, register or ask for a new
verification link, so that nobody can guess passwords or send many emails.

## Requirements

### Requirement: Limit for logins (protects FR 1.8)
The system SHALL accept at most 10 login requests per minute from one IP
address. Successful and refused logins SHALL both count. Further requests SHALL
be refused for one minute, also with the right password.

#### Scenario: Eleventh login in a minute
- **GIVEN** an IP address sent 10 login requests in the last minute
- **WHEN** it sends another one with the right password
- **THEN** the request is refused and the person is not logged in

#### Scenario: After the waiting time
- **GIVEN** an IP address was refused because of too many logins
- **WHEN** it sends a login request with the right data more than one minute later
- **THEN** the person is logged in

### Requirement: Limit for registrations (protects FR 1.1)
The system SHALL accept at most 5 registration requests per minute from one IP
address. Further requests SHALL be refused for one minute and SHALL create no
account.

#### Scenario: Sixth registration in a minute
- **GIVEN** an IP address sent 5 registration requests in the last minute
- **WHEN** it sends another valid one
- **THEN** the request is refused, no account is created and no email is sent

### Requirement: Limit for new verification links (protects FR 1.6)
The system SHALL accept at most 5 requests for a new verification link per
minute from one IP address. Further requests SHALL be refused for one minute
and SHALL send no email.

#### Scenario: Sixth request in a minute
- **GIVEN** an IP address asked 5 times for a new verification link in the last minute
- **WHEN** it asks again
- **THEN** the request is refused and no email is sent

### Requirement: Limits are separate (protects FR 1.1, FR 1.6, FR 1.8)
Each limit SHALL count only its own kind of request and only the requests of
one IP address.

#### Scenario: Another kind of request
- **GIVEN** an IP address has reached the limit for registrations
- **WHEN** it sends a login request
- **THEN** the login request is accepted

#### Scenario: Another IP address
- **GIVEN** one IP address has reached the limit for logins
- **WHEN** another IP address sends a login request
- **THEN** that request is accepted

### Requirement: Message after too many attempts (NFR-12)
When a limit is reached, the page SHALL show "Too many attempts. Please try
again in a minute." and SHALL keep the text in the form, except passwords on the
login page.

#### Scenario: Too many logins
- **WHEN** a login is refused because of the limit
- **THEN** the login page shows "Too many attempts. Please try again in a minute."

#### Scenario: Too many registrations or new links
- **WHEN** a registration or a request for a new link is refused because of the limit
- **THEN** the same page stays open and shows "Too many attempts. Please try again in a minute."
