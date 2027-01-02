# sessions Specification

## Purpose

Keeps a person logged in on a device between requests, ends the login after a
time without activity or on "Log out", and decides who may open which page.

## Requirements

### Requirement: A login lasts across pages (FR 1.8)
After a login the system SHALL remember the person on this device, so that the
person stays logged in when opening another page or loading the page again.

#### Scenario: Page is loaded again
- **GIVEN** a User is logged in and is on the home page
- **WHEN** the User loads the page again
- **THEN** the home page is shown and the User is still logged in

### Requirement: The login is protected in the browser (FR 1.8)
The browser SHALL hold only a random secret with at least 128 bits of
randomness, in a cookie that scripts on the page cannot read. The server SHALL
store only a hash of it. Each login SHALL create a new secret. When the app
runs over HTTPS, the cookie SHALL be sent only over HTTPS.

#### Scenario: Cookie after login
- **WHEN** a login succeeds
- **THEN** the answer sets a cookie marked HttpOnly and SameSite=Lax
- **AND** the value of the cookie is not stored in the database as it is

#### Scenario: Invented secret
- **WHEN** a request carries a cookie with a secret that the system never created
- **THEN** the request is treated as not logged in

### Requirement: End after 30 minutes without activity (NFR-06)
The system SHALL end a login when 30 minutes have passed since the last request
of that device. The server SHALL check this on every request.

#### Scenario: Still active
- **GIVEN** the last request of a logged-in person was 29 minutes ago
- **WHEN** the person opens an inner page
- **THEN** the page opens

#### Scenario: Timed out
- **GIVEN** the last request of a logged-in person was 31 minutes ago
- **WHEN** a request for protected data is sent with the old cookie
- **THEN** the server refuses it and says that the time is over

### Requirement: Every request restarts the 30 minutes (NFR-06)
Every request that a logged-in device sends to the server SHALL restart the 30
minutes, also a request to an endpoint that needs no login.

#### Scenario: Activity keeps the login alive
- **GIVEN** a person logged in 50 minutes ago and sent a request 25 minutes ago
- **WHEN** the person sends another request
- **THEN** the person is still logged in

#### Scenario: Request that needs no login
- **GIVEN** a logged-in person whose last request was 20 minutes ago asks for a new verification link
- **WHEN** the person opens an inner page 20 minutes later
- **THEN** the page opens

### Requirement: Message after a time-out (NFR-06)
After a time-out, the next action of the person that needs the server SHALL lead
to the login page with the message "Time out. Please log in again."

#### Scenario: Open a page after the time-out
- **GIVEN** the login of a person has timed out
- **WHEN** the person opens an inner page
- **THEN** the login page opens with the message "Time out. Please log in again."

#### Scenario: Log out after the time-out
- **GIVEN** the login of a person has timed out while the home page was open
- **WHEN** the person selects "Log out"
- **THEN** the login page opens with the message "Time out. Please log in again."

#### Scenario: Log in again
- **GIVEN** the login page shows "Time out. Please log in again."
- **WHEN** the person logs in with the right data
- **THEN** the home page or the Administrator area opens

### Requirement: Log out (FR 1.17)
The home page and the Administrator area SHALL offer a "Log out" button. It
SHALL end the login on the server and open the first page. The old cookie SHALL
NOT work any more.

#### Scenario: User or Administrator logs out (alternative flow 9e)
- **GIVEN** a User or an Administrator is logged in
- **WHEN** the person selects "Log out"
- **THEN** the login page is shown without a time-out message

#### Scenario: Old cookie after logging out
- **GIVEN** a person logged out
- **WHEN** a request is sent with the cookie from before
- **THEN** the server treats the request as not logged in

#### Scenario: Back button after logging out
- **GIVEN** a person logged out
- **WHEN** the person goes back to the home page with the browser
- **THEN** the login page is shown

#### Scenario: Logging out does not work
- **WHEN** the person selects "Log out" and the server cannot be reached
- **THEN** the page stays open and shows "Something went wrong. Please try again later."

### Requirement: Several devices (FR 1.8, FR 1.17)
A person SHALL be able to be logged in on several devices at the same time.
Logging out or a time-out on one device SHALL NOT change the login on another.

#### Scenario: Log out on one device
- **GIVEN** a User is logged in on a phone and on a computer
- **WHEN** the User logs out on the phone
- **THEN** the User is still logged in on the computer

### Requirement: Inner pages need a login (FR 1.10)
The home page and the Administrator area are inner pages. When a person who is
not logged in opens one, the login page SHALL be shown instead. The server SHALL
refuse every request without a login, except requests to endpoints that are
open to Visitors.

#### Scenario: Visitor opens the home page
- **WHEN** a person who was not logged in opens the home page
- **THEN** the login page is shown without a time-out message

#### Scenario: Request without a login
- **WHEN** a request for protected data is sent without a cookie
- **THEN** the server refuses it and sends no data

#### Scenario: Open endpoints
- **WHEN** a Visitor registers, verifies an email, asks for a new verification link or logs in
- **THEN** the request is accepted without a login

### Requirement: Each role has its own start page (FR 1.10)
A User who opens the Administrator area SHALL be led to the home page, and an
Administrator who opens the home page SHALL be led to the Administrator area.

#### Scenario: User opens the Administrator area
- **WHEN** a logged-in User opens the address of the Administrator area
- **THEN** the home page is shown

#### Scenario: Administrator opens the home page
- **WHEN** a logged-in Administrator opens the address of the home page
- **THEN** the Administrator area is shown

### Requirement: Login page for a logged-in person (FR 1.10)
When a logged-in person opens the login page or the root address of the app, the
system SHALL open the home page for a User and the Administrator area for an
Administrator.

#### Scenario: User opens the login page
- **WHEN** a logged-in User opens the login page
- **THEN** the home page is shown

#### Scenario: Administrator opens the root address
- **WHEN** a logged-in Administrator opens the root address
- **THEN** the Administrator area is shown

### Requirement: Little data about a login is stored (NFR-07)
For a login the system SHALL store only the account, the hash of the secret and
the times that are needed to end it. It SHALL NOT store the IP address or the
browser of the person.

#### Scenario: Stored data
- **WHEN** a person logs in
- **THEN** the stored data contains no IP address and no name of the browser or device

### Requirement: Inner pages on small screens (NFR-11)
The placeholder pages SHALL be fully usable at a width of 360 px without
horizontal scrolling.

#### Scenario: Narrow screen
- **WHEN** the home page or the Administrator area is shown at a width of 360 px
- **THEN** the heading, the text and "Log out" are visible and usable without horizontal scrolling

### Requirement: Simple English texts for inner pages (NFR-12)
All texts of the placeholder pages and the time-out message SHALL be in English
and SHALL use simple words.

#### Scenario: Time-out text
- **WHEN** the message after a time-out is shown
- **THEN** it is "Time out. Please log in again." and contains no technical word
