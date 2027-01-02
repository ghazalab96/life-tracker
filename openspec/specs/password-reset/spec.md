# password-reset Specification

## Purpose

Lets a person who forgot the password set a new one through a link sent by
email, without showing to anybody else which email addresses have an account.

## Requirements

### Requirement: Way to the request form (FR 1.12)
The login page SHALL show a "Forgot password" link that opens a form with the
labelled field "Email" and the button "Send link". The form SHALL be open to
everybody, without a login.

#### Scenario: Open the form (alternative flow 8a)
- **WHEN** the Visitor selects "Forgot password" on the login page
- **THEN** the form with the field "Email" and the button "Send link" is shown

#### Scenario: Field left empty
- **WHEN** the Visitor selects "Send link" with an empty field
- **THEN** the field shows "This field is required." and no email is sent

### Requirement: The same message for every email (FR 1.13)
After every accepted request the page SHALL show "If an account uses this email,
we sent a link to it. No email? Please try again later." The message SHALL be
the same when no account uses the email, when the account is banned, when the
input is not an email address, and when the email could not be sent.

#### Scenario: Email of an account (alternative flow 8a)
- **GIVEN** a User with the email "anna@example.com"
- **WHEN** the Visitor asks for a link for "anna@example.com"
- **THEN** the page shows "If an account uses this email, we sent a link to it. No email? Please try again later."

#### Scenario: Unknown email (alternative flow 8a)
- **GIVEN** no account uses "nobody@example.com"
- **WHEN** the Visitor asks for a link for "nobody@example.com"
- **THEN** no email is sent and the page shows the same message

#### Scenario: Not an email address
- **WHEN** the Visitor asks for a link for "anna.example.com"
- **THEN** no email is sent and the page shows the same message

### Requirement: The response time reveals nothing (FR 1.13)
The system SHALL answer a request for a link without waiting for the search for
the account or for the sending of the email, so that the response time does not
show whether the email has an account.

#### Scenario: Slow Email Service
- **GIVEN** the Email Service needs 10 seconds to accept an email
- **WHEN** a Visitor asks for a link for the email of an account
- **THEN** the answer comes before the email is sent, as for an unknown email

### Requirement: Link by email (FR 1.14)
When the email belongs to an account that is not banned, the system SHALL send
one email with a link through the Email Service to the stored address. This
applies to Users and Administrators, also when the email is not verified. The
email SHALL be compared without regard to case, and spaces around it SHALL be
removed.

#### Scenario: Email is sent
- **GIVEN** a User with the email "anna@example.com"
- **WHEN** a Visitor asks for a link for " Anna@Example.com "
- **THEN** one email with the subject "Set a new password for life tracker" is sent to "anna@example.com"
- **AND** it contains a link to the page for the new password

#### Scenario: Administrator
- **GIVEN** an Administrator with the email "admin@example.com"
- **WHEN** a Visitor asks for a link for "admin@example.com"
- **THEN** a link is sent to "admin@example.com"

#### Scenario: Email not verified
- **GIVEN** a User whose email is not verified
- **WHEN** a Visitor asks for a link for this email
- **THEN** a link is sent to this email

### Requirement: No email for a banned account (FR 1.11, FR 1.14)
When the account is banned, the system SHALL send no email. The login SHALL
still show that the account is banned.

#### Scenario: Banned account
- **GIVEN** a banned account with the email "anna@example.com"
- **WHEN** a Visitor asks for a link for "anna@example.com"
- **THEN** no email is sent and the page shows the same message as always

#### Scenario: Account banned after the link was sent
- **GIVEN** a person got a link and the account was banned after that
- **WHEN** the person sets a new password with the link and logs in with it
- **THEN** the login is refused with "Your account is banned. You cannot log in."

### Requirement: One more try when the email fails (NFR-13)
When sending the email fails, the system SHALL try once more. When that fails
too, the page SHALL NOT show an error, because an error would show that the
account exists.

#### Scenario: Second try works
- **GIVEN** the Email Service fails once and then works
- **WHEN** a Visitor asks for a link for the email of an account
- **THEN** exactly one email is delivered

#### Scenario: Both tries fail
- **GIVEN** the Email Service always fails
- **WHEN** a Visitor asks for a link for the email of an account
- **THEN** the Email Service was tried exactly twice
- **AND** the page shows the same message as always

### Requirement: Secret in the link (FR 1.14)
Each link SHALL contain a random secret with at least 128 bits of randomness
that belongs to exactly one account. The system SHALL store only a hash of it. A
link for verifying an email SHALL NOT work for setting a password, and the other
way round.

#### Scenario: Stored secret
- **WHEN** a link is sent
- **THEN** its secret is not stored in the database as it is

#### Scenario: Wrong kind of link
- **WHEN** the secret of a verification link is used to set a new password
- **THEN** it is refused and the password stays the same

### Requirement: A link is valid for 60 minutes (FR 1.15)
A link SHALL work for 60 minutes after it was created. After that the system
SHALL refuse it.

#### Scenario: Link 59 minutes old
- **GIVEN** a link was created 59 minutes ago
- **WHEN** the person sets a new password with it
- **THEN** the new password is saved

#### Scenario: Link 61 minutes old (alternative flow 8b)
- **GIVEN** a link was created 61 minutes ago
- **WHEN** the person opens it
- **THEN** the page shows "This link has expired or was already used."

### Requirement: A link works only once (FR 1.15)
After a new password was set with a link, the system SHALL refuse this link.

#### Scenario: Link already used (alternative flow 8b)
- **GIVEN** a person set a new password with a link
- **WHEN** the same link is opened again
- **THEN** the page shows "This link has expired or was already used."

#### Scenario: Two requests at the same time
- **WHEN** two requests use the same link at the same moment with different passwords
- **THEN** only one of them changes the password and the other one is refused

### Requirement: A new request replaces older links (FR 1.15)
When the system creates a new link for an account, every older unused link for a
new password of this account SHALL stop working. Verification links SHALL NOT
change.

#### Scenario: Older link
- **GIVEN** a person asked for a link twice and got two emails
- **WHEN** the person opens the first link
- **THEN** the page shows "This link has expired or was already used."
- **AND** the second link works

### Requirement: Check when the page opens (FR 1.15)
When a link is opened, the system SHALL check it before it shows the form.
Opening SHALL NOT use up the link.

#### Scenario: Link is opened twice
- **GIVEN** a person opened a valid link and closed the page
- **WHEN** the person opens the link again within 60 minutes
- **THEN** the form for the new password is shown

#### Scenario: Server cannot be reached
- **WHEN** the link is opened and the server cannot be reached
- **THEN** the page shows "Something went wrong. Please try again later." and no form

### Requirement: Page for a refused link (FR 1.15)
For a wrong, used or expired link the page SHALL show "This link has expired or
was already used." and the link "Send a new link", which opens the request form.
It SHALL show no password fields.

#### Scenario: Wrong or incomplete link (alternative flow 8b)
- **WHEN** a link with an unknown secret or without a secret is opened
- **THEN** the page shows "This link has expired or was already used." and "Send a new link"

#### Scenario: Ask for a new link (alternative flow 8b)
- **WHEN** the person selects "Send a new link" on this page
- **THEN** the request form with the field "Email" opens

#### Scenario: Link expires while the form is open (alternative flow 8b)
- **GIVEN** the form was opened with a valid link that has expired since then
- **WHEN** the person sends a new password
- **THEN** the password stays the same and the page for a refused link is shown

### Requirement: Form for the new password (FR 1.16)
For a valid link the page SHALL show the labelled fields "New password" and
"Confirm new password" and the button "Save password". The fields SHALL hide
what is typed.

#### Scenario: Form is shown (alternative flow 8a)
- **WHEN** a person opens a valid link
- **THEN** the page shows both fields and the button "Save password"

#### Scenario: Field left empty
- **WHEN** the person selects "Save password" with one or both fields empty
- **THEN** each empty field shows "This field is required." and the password stays the same

### Requirement: Password rule for the new password (FR 1.3, FR 1.16)
The server SHALL check the new password with the rule and the messages of the
registration. A refused password SHALL NOT use up the link. The form SHALL stay
open with both fields empty and show every error next to its field.

#### Scenario: Rule is broken
- **WHEN** the person sends the new password "abc1234" twice
- **THEN** the form shows "Password must have at least 8 characters, a letter and a digit."

#### Scenario: Passwords differ
- **WHEN** the person sends "secret123" and "secret124"
- **THEN** the form shows "Passwords do not match."

#### Scenario: Try again with the same link
- **GIVEN** a new password was refused because of the rule
- **WHEN** the person sends a valid one within the 60 minutes
- **THEN** the new password is saved

### Requirement: After a successful reset (FR 1.16)
The system SHALL save the new password and the page SHALL open the login page.
The person SHALL NOT be logged in by the reset. The old password SHALL NOT work
any more.

#### Scenario: New password is saved (alternative flow 8a)
- **GIVEN** a User "anna_k" opened a valid link
- **WHEN** the person sends "newsecret1" twice
- **THEN** the login page is shown
- **AND** the login with "newsecret1" works and the login with the old password is refused

### Requirement: A reset ends all logins (protects FR 1.16)
A successful reset SHALL end every login of the account on all devices. Such a
device SHALL show the existing message "Time out. Please log in again." with its
next action that needs the server. Logins of other accounts SHALL NOT change.

#### Scenario: Logged in on two devices
- **GIVEN** a User is logged in on a phone and on a computer
- **WHEN** the User sets a new password with a link
- **THEN** the next action on each device opens the login page with "Time out. Please log in again."

#### Scenario: Refused reset
- **GIVEN** a User is logged in
- **WHEN** somebody tries to set a new password with a wrong link
- **THEN** the User stays logged in

### Requirement: A reset verifies the email (FR 1.5, FR 1.16)
A successful reset SHALL mark the email of a User as verified, because the link
came from this email. Only opening the link SHALL NOT do this.

#### Scenario: Email was not verified
- **GIVEN** a User whose email is not verified got a link
- **WHEN** the User sets a new password with it and logs in
- **THEN** the home page opens

#### Scenario: Link is only opened
- **GIVEN** a User whose email is not verified got a link
- **WHEN** the link is opened and no new password is sent
- **THEN** the email is still not verified

### Requirement: Limit for asking for a link (protects FR 1.12)
The system SHALL accept at most 5 requests for a link per minute from one IP
address. Further requests SHALL be refused for one minute, whether or not the
email has an account. This limit SHALL count only this kind of request.

#### Scenario: Sixth request in a minute
- **GIVEN** an IP address asked 5 times for a link in the last minute
- **WHEN** it asks again
- **THEN** no email is sent and the page shows "Too many attempts. Please try again in a minute."
- **AND** the field "Email" keeps its text

#### Scenario: Another kind of request
- **GIVEN** an IP address has reached this limit
- **WHEN** it sends a login request
- **THEN** the login request is accepted

### Requirement: No password data in answers (NFR-03)
The new password SHALL be stored only as a salted hash. No answer, log entry or
email SHALL contain a password or a password hash.

#### Scenario: Successful reset
- **WHEN** a new password is saved
- **THEN** the answer contains neither the password nor its hash, and the database contains only the hash

### Requirement: Pages on small screens (NFR-11)
The request form and the page for the new password SHALL be fully usable at a
width of 360 px without horizontal scrolling.

#### Scenario: Narrow screen
- **WHEN** one of the pages shows a message at a width of 360 px
- **THEN** every field, message, link and button is visible and usable without horizontal scrolling

### Requirement: Simple English texts (NFR-12)
All texts of the pages and of the email SHALL be in English and SHALL use simple
words. They SHALL NOT contain technical words such as "token", "session" or an
error code.

#### Scenario: Unexpected error
- **WHEN** a form is sent and the server cannot be reached
- **THEN** the page stays open and shows "Something went wrong. Please try again later."
