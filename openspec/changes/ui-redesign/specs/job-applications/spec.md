# Spec Delta

## ADDED Requirements

### Requirement: Board and list (FR 2.11)
On a screen with enough room, the page of a tracker SHALL offer the views "Board" and
"List", with the board first. The chosen view SHALL stay after loading the page again
and after closing the details. On a phone it SHALL always be the list, without a
choice.

#### Scenario: Keep the list
- **GIVEN** a member chose "List" on a desktop screen
- **WHEN** the member opens an application, closes it and loads the page again
- **THEN** the list is still shown

#### Scenario: Phone
- **WHEN** a member opens the tracker at a width of 360 px
- **THEN** the list is shown and there is no choice between board and list

### Requirement: Columns of the board (FR 2.3, FR 2.11)
The board SHALL have the columns Wishlist, Applied, Interview, Offer and Closed, each
with its number of applications. Closed SHALL hold Accepted, Rejected and Withdrawn
and SHALL show on each card which one it is. In each column, the application that was
added last SHALL be first.

#### Scenario: Closed applications
- **GIVEN** a tracker has one accepted and one rejected application
- **WHEN** a member opens the board and the column Closed
- **THEN** it shows the number 2 and both cards, one with "Accepted" and one with "Rejected"

#### Scenario: Empty column
- **WHEN** no application has the status Offer
- **THEN** the column Offer is shown with the number 0

### Requirement: Data on a card (FR 2.11, FR 2.12)
A card SHALL show company, position, job type and progress, the location if there is
one, and one date with its meaning: the deadline for Wishlist and Offer, the
application date for Applied and closed applications, and the next interview for
Interview. Without such a date, none SHALL be shown.

#### Scenario: Next interview
- **GIVEN** it is 14 December and an application has the status Interview and interviews on 10, 17 and 20 December
- **WHEN** a member looks at its card
- **THEN** the card shows "Interview 17 Dec" and 50 %

#### Scenario: All interviews are over
- **GIVEN** an application has the status Interview and only interviews in the past
- **WHEN** a member looks at its card
- **THEN** the card shows no date

### Requirement: Move a card by dragging (FR 2.9, FR 2.10)
An Owner or Editor SHALL be able to drag a card to another column with the mouse. This
SHALL change the status, the progress and the status history like a change on the
details page. A card that is dropped in its own column or outside SHALL NOT change.

#### Scenario: Applied to Interview
- **GIVEN** an application with an application date has the status Applied
- **WHEN** an Editor drops its card in the column Interview
- **THEN** it has the status Interview and 50 %, its history has a new entry, and the page says "Moved to Interview"

#### Scenario: Own column
- **WHEN** an Editor drops a card in the column where it was
- **THEN** nothing is saved and the history has no new entry

#### Scenario: Saving does not work
- **WHEN** an Editor drops a card in another column and the server cannot be reached
- **THEN** the card goes back to its old column and the page shows "Something went wrong. Please try again later."

### Requirement: Status menu on every card (FR 2.9)
For an Owner or Editor, every card on the board and in the list SHALL have a menu with
all seven statuses that changes the status in the same way as dragging. It SHALL work
with the keyboard and by touch, and SHALL mark the status of now.

#### Scenario: Only the keyboard
- **GIVEN** an application has the status Interview
- **WHEN** an Editor opens the menu of its card with the keyboard and chooses "Offer"
- **THEN** the application has the status Offer and the focus is on the menu button of the same card

#### Scenario: Phone
- **WHEN** an Editor chooses "Rejected" in the menu of a card at a width of 360 px
- **THEN** the application has the status Rejected, without another question

### Requirement: Ask how it ended (FR 2.3, FR 2.9)
When a card from another column is dropped in Closed, the page SHALL ask "How did it
end?" with the answers Accepted, Rejected and Withdrawn, with none chosen. Nothing
SHALL be saved before the person confirms.

#### Scenario: Rejected
- **GIVEN** an application has the status Interview
- **WHEN** an Editor drops its card in Closed, chooses "Rejected" and confirms
- **THEN** it has the status Rejected, is in the column Closed and keeps 50 %

#### Scenario: Cancel
- **GIVEN** the page asks "How did it end?"
- **WHEN** the person selects "Cancel" or presses Escape
- **THEN** the card is in its old column and nothing is saved

### Requirement: Date question when moving (FR 2.5)
When a card without an application date is moved to Applied, Interview, Offer or
Accepted, by dragging or with the menu, the page SHALL ask "When did you apply?" with
today filled in, before it saves. For Accepted after dropping in Closed, both
questions SHALL be in one step.

#### Scenario: Wishlist to Applied (alternative flow 4b)
- **GIVEN** an application has the status Wishlist and no application date
- **WHEN** an Editor drops its card in Applied and confirms the date
- **THEN** the status and the date are saved together

#### Scenario: Cancel the question
- **GIVEN** the page asks "When did you apply?"
- **WHEN** the person selects "Cancel"
- **THEN** the card is in its old column and nothing is saved

#### Scenario: Wishlist to Accepted
- **GIVEN** an application has the status Wishlist and no application date
- **WHEN** an Editor drops its card in Closed and chooses "Accepted"
- **THEN** the same question also asks "When did you apply?"

### Requirement: Steps in the details (FR 2.12, FR 2.13)
The details SHALL show the steps Wishlist, Applied, Interview, Offer and Accepted and
mark up to which one the progress goes, also for screen readers. The percentage SHALL
stay visible.

#### Scenario: Interview
- **WHEN** a member opens an application with the status Interview
- **THEN** Wishlist, Applied and Interview are marked as reached, and 50 % is shown

#### Scenario: Rejected after an interview
- **GIVEN** an application changed from Interview to Rejected
- **WHEN** a member opens it
- **THEN** the same three steps are marked, and the status Rejected is shown

### Requirement: Details beside the board (FR 2.13)
On a screen with enough room, the details SHALL open above the page of the tracker at
its side, and on a phone as a full page. They SHALL have their own address in both
cases. A close button and the Escape key SHALL lead back to the page of the tracker.

#### Scenario: Load the page again
- **GIVEN** the details of an application are open beside the board
- **WHEN** the member loads the page again
- **THEN** the same details are open beside the board

#### Scenario: Back button
- **GIVEN** a member opened the details from the board
- **WHEN** the member uses the back button of the browser
- **THEN** the details are closed and the board is shown

#### Scenario: Change in the details
- **GIVEN** the details of an application are open beside the board
- **WHEN** an Editor changes the status there and closes the details
- **THEN** the card is in the column of the new status

## MODIFIED Requirements

### Requirement: List of applications (FR 2.11)
An application tracker SHALL show every member its applications, each
with company, position, job type, status and a progress bar. In the list view, the
application that was added last SHALL be first, and the list SHALL be one simple
column.

#### Scenario: Open a tracker with applications
- **GIVEN** a tracker has applications
- **WHEN** a member opens it
- **THEN** each application is shown with company, position, job type, status and progress bar
- **AND** selecting one opens its details

#### Scenario: No applications yet
- **WHEN** a member opens a tracker without applications
- **THEN** the page shows "No applications yet."

#### Scenario: Applications of another tracker
- **GIVEN** a User has two application trackers
- **WHEN** the User opens one of them
- **THEN** only the applications of this tracker are shown

### Requirement: Add an application (FR 2.1)
An Owner or Editor SHALL be able to add an application with company, position, job
type, status and application date. After saving, the page of the tracker SHALL open
and contain the new application.

#### Scenario: Add with the required data
- **GIVEN** an Owner selected "Add application"
- **WHEN** the Owner enters company, position, job type and application date and saves
- **THEN** the application is saved with the status Applied and is the first one in the list, or in its column on the board

#### Scenario: Required fields are empty (alternative flow 4a)
- **WHEN** company, position, job type or the needed application date is empty and the person saves
- **THEN** each of these fields shows "This field is required." and nothing is saved

#### Scenario: Saving does not work
- **WHEN** the person saves and the server cannot be reached
- **THEN** the form stays open with all entered data and shows "Something went wrong. Please try again later."

### Requirement: Edit an application (FR 2.16)
An Owner or Editor SHALL be able to change all data of an application, with the
same checks as for a new one. The form SHALL NOT change the status. It is changed
only on the details page and on the cards, so that the history stays complete.

#### Scenario: Save changes (alternative flow 7a)
- **WHEN** a person changes the location, empties the salary and saves
- **THEN** the details show the new location and no salary
- **AND** the status and the status history are as before

#### Scenario: Wrong input
- **WHEN** a person empties the company and saves
- **THEN** the field shows "This field is required." and the saved data stays as it was

#### Scenario: Cancel
- **WHEN** a person changes data in the form and selects "Cancel"
- **THEN** the details open and nothing is changed

### Requirement: Change the status (FR 2.9)
An Owner or Editor SHALL be able to change the status in the details and on the cards,
from every status to every other one.

#### Scenario: Next step
- **GIVEN** an application has the status Applied
- **WHEN** a person changes it to Interview
- **THEN** the details show Interview, 50 % and a new entry in the history

#### Scenario: Step back
- **GIVEN** an application has the status Rejected
- **WHEN** a person changes it to Interview
- **THEN** the change is saved and the history also still contains Rejected

### Requirement: Delete an application (FR 2.17)
An Owner or Editor SHALL be able to delete an application. The system SHALL ask
for a confirmation first. After it, the application SHALL be removed for good,
with its status history.

#### Scenario: Confirm (alternative flow 7c)
- **GIVEN** a person selected "Delete application" and the page asks "Delete this application for good? You cannot bring it back."
- **WHEN** the person selects "Delete"
- **THEN** the page of the tracker opens without this application, and its data and history no longer exist

#### Scenario: Cancel (alternative flow 7c)
- **GIVEN** the page asks for the confirmation
- **WHEN** the person selects "Cancel"
- **THEN** the details are shown and nothing is deleted

#### Scenario: Already deleted
- **GIVEN** two Editors have the details of the same application open and one deletes it
- **WHEN** the other one saves a change
- **THEN** the page shows "We could not find this page." and the application stays deleted

### Requirement: Only members with the right role (FR 2.18, NFR-05)
The applications of a tracker SHALL be visible only to its members. Only an Owner
or Editor SHALL be able to add, edit or delete an application or change its status.

#### Scenario: Viewer
- **WHEN** a Viewer opens the board, the list and the details
- **THEN** all data is visible, without "Add application", "Edit", "Change status", "Delete application" and the status menu, and no card can be dragged

#### Scenario: Viewer sends a change
- **WHEN** a request by a Viewer to add, edit or delete an application or to change its status is sent directly to the server
- **THEN** the server refuses it and changes nothing

### Requirement: Speed (NFR-01, NFR-02)
A board or list with 500 applications SHALL be shown within 2 seconds. Saving an
application SHALL be confirmed within 2 seconds.

#### Scenario: Long list
- **GIVEN** a tracker has 500 applications, each with 5 entries in the history
- **WHEN** a member opens it as board or as list
- **THEN** all applications are shown within 2 seconds
