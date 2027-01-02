# job-applications Specification

## Purpose

Lets the members of an application tracker record job applications, follow their
status and progress, and see how each one developed.

## Requirements

### Requirement: List of applications (FR 2.11)
An application tracker SHALL show every member the list of its applications, each
with company, position, job type, status and a progress bar. The application that
was added last SHALL be first. The list SHALL be one simple column.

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
type, status and application date. After saving, the list SHALL open and contain
the new application.

#### Scenario: Add with the required data
- **GIVEN** an Owner selected "Add application"
- **WHEN** the Owner enters company, position, job type and application date and saves
- **THEN** the application is saved with the status Applied and is the first one in the list

#### Scenario: Required fields are empty (alternative flow 4a)
- **WHEN** company, position, job type or the needed application date is empty and the person saves
- **THEN** each of these fields shows "This field is required." and nothing is saved

#### Scenario: Saving does not work
- **WHEN** the person saves and the server cannot be reached
- **THEN** the form stays open with all entered data and shows "Something went wrong. Please try again later."

### Requirement: Fixed list of job types (FR 2.2)
The system SHALL accept as job type only Internship, Working student, Part-time,
Full-time, Freelance or Other. The form SHALL offer them as a list, with none
chosen at first.

#### Scenario: Choose a job type
- **WHEN** the form for a new application is shown
- **THEN** the field "Job type" offers exactly these six values

#### Scenario: Another value
- **WHEN** a request with another job type is sent directly to the server
- **THEN** the server refuses it and saves nothing

### Requirement: Fixed list of statuses (FR 2.3)
The system SHALL accept as status only Wishlist, Applied, Interview, Offer,
Accepted, Rejected or Withdrawn. For a new application, Applied SHALL be chosen
unless the person chooses another one.

#### Scenario: Default status
- **WHEN** the form for a new application opens
- **THEN** the status Applied is chosen

#### Scenario: Another value
- **WHEN** a request with another status is sent directly to the server
- **THEN** the server refuses it and saves nothing

### Requirement: Application date of a new application (FR 2.1, FR 2.4)
A new application SHALL need an application date, except with the status Wishlist.
With Wishlist the date SHALL be optional.

#### Scenario: Wishlist without a date (alternative flow 4b)
- **WHEN** a person adds an application with the status Wishlist and no application date
- **THEN** the application is saved

#### Scenario: Other status without a date
- **WHEN** a person adds an application with any other status, also Rejected or Withdrawn, and no application date
- **THEN** the field shows "This field is required." and nothing is saved

### Requirement: Optional data (FR 2.6)
An application SHALL be able to have interview dates, a deadline, a link, a
location, a contact person, a salary and documents. All of them SHALL be optional.
Contact person and salary SHALL be free text.

#### Scenario: Save optional data
- **WHEN** a person fills in all optional fields and saves
- **THEN** the details show all of them as they were entered

#### Scenario: Free text
- **WHEN** a person enters the salary "about 2,500 € per month" and the contact person "Ms Berger, hr@bluepeak.example"
- **THEN** both are saved as they are

#### Scenario: Text too long
- **WHEN** a person enters more characters than a field allows
- **THEN** the field shows how many characters are possible and nothing is saved

### Requirement: Several interview dates (FR 2.6)
An application SHALL be able to have up to 20 interviews. Each SHALL have a date
and MAY have a time. They SHALL be shown in the order of their dates and times.

#### Scenario: Two interviews
- **WHEN** a person enters an interview on 19 December at 10:00 and one on 12 December without a time
- **THEN** the details show 12 December first, without a time, and then 19 December, 10:00

#### Scenario: Remove an interview
- **GIVEN** an application has two interviews
- **WHEN** a person removes one of them in the form and saves
- **THEN** only the other one is shown

#### Scenario: Time without a date
- **WHEN** a person enters a time for an interview but no date and saves
- **THEN** the form shows "Enter a date for every interview." and nothing is saved

### Requirement: Documents are only text (FR 2.7)
The system SHALL store documents only as a name or a short note. It SHALL NOT
offer or accept the upload of a file.

#### Scenario: Name of a document
- **WHEN** a person enters "CV v3, cover letter" under documents and saves
- **THEN** the details show this text, and the form has no way to choose a file

### Requirement: Safe links (FR 2.6)
The system SHALL accept a link only if it starts with `http://` or `https://`.

#### Scenario: Link that is not a web address
- **WHEN** a person enters "javascript:alert(1)" or "bluepeak.example" as link and saves
- **THEN** the field shows "Enter a link that starts with http:// or https://." and nothing is saved

### Requirement: Real dates (FR 2.1, FR 2.6)
The system SHALL accept only dates and times that exist. A date SHALL be shown as
the same day to every member, in every time zone.

#### Scenario: Date that does not exist
- **WHEN** a request with the application date 30 February is sent directly to the server
- **THEN** the server refuses it and saves nothing

#### Scenario: Date or time only partly filled in
- **WHEN** a person fills in only a part of a date or time, also an optional one, and saves
- **THEN** the field shows "Enter a valid date." or "Enter a valid time." and nothing is saved

### Requirement: Separate fields (NFR-10)
The system SHALL store every field of an application separately under a clear name.
Job type and status SHALL be stored as one of their fixed values.

#### Scenario: Stored application
- **WHEN** an application with all data is saved
- **THEN** each field can be read from the stored data on its own, without taking a text apart

### Requirement: Details of an application (FR 2.13)
Every member SHALL be able to open the details of an application. They SHALL show
all its data, the progress bar and the status history. Optional fields without a
value SHALL be left out.

#### Scenario: Open the details
- **WHEN** a member, also a Viewer, selects an application in the list
- **THEN** all its data, the progress bar and the status history are shown

#### Scenario: Application of another tracker
- **GIVEN** a User is a member of a tracker
- **WHEN** the User asks for an application of another tracker under the address of this tracker
- **THEN** the page shows "We could not find this page."

### Requirement: Edit an application (FR 2.16)
An Owner or Editor SHALL be able to change all data of an application, with the
same checks as for a new one. The status SHALL be changed only on the details
page, so that the history stays complete.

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

### Requirement: Application date when editing (FR 2.4)
When an application is edited, its application date SHALL be required with the
status Applied, Interview, Offer or Accepted. With Wishlist, Rejected or Withdrawn
it SHALL be optional, because a wished job can be rejected or withdrawn without
ever being applied for.

#### Scenario: Empty the date of an active application
- **GIVEN** an application has the status Interview
- **WHEN** a person empties the application date and saves
- **THEN** the field shows "This field is required." and nothing is changed

#### Scenario: Edit a withdrawn wish
- **GIVEN** an application changed from Wishlist to Withdrawn and has no application date
- **WHEN** a person changes the location and saves
- **THEN** the change is saved without asking for a date

### Requirement: Change the status (FR 2.9)
An Owner or Editor SHALL be able to change the status on the details page, from
every status to every other one.

#### Scenario: Next step
- **GIVEN** an application has the status Applied
- **WHEN** a person changes it to Interview
- **THEN** the details show Interview, 50 % and a new entry in the history

#### Scenario: Step back
- **GIVEN** an application has the status Rejected
- **WHEN** a person changes it to Interview
- **THEN** the change is saved and the history also still contains Rejected

### Requirement: Ask for the application date (FR 2.5)
When an application without an application date changes to Applied, Interview,
Offer or Accepted, the system SHALL ask for the date and suggest today, before it
saves the new status. It SHALL NOT ask when a date is already saved, or for the
other statuses.

#### Scenario: Wishlist to Applied (alternative flow 4b)
- **GIVEN** an application has the status Wishlist and no application date
- **WHEN** a person chooses Applied
- **THEN** the page asks "When did you apply?" with today's date filled in
- **AND** after confirming, the status and the date are saved together

#### Scenario: Another day
- **GIVEN** the page asks for the application date
- **WHEN** the person enters yesterday and confirms
- **THEN** yesterday is saved as the application date

#### Scenario: Wishlist to Interview
- **GIVEN** an application has the status Wishlist and no application date
- **WHEN** a person chooses Interview, Offer or Accepted
- **THEN** the page asks for the application date in the same way

#### Scenario: Wishlist to Rejected or Withdrawn
- **GIVEN** an application has the status Wishlist and no application date
- **WHEN** a person changes it to Rejected or Withdrawn
- **THEN** the status is saved without asking for a date

#### Scenario: Date is missing in the request
- **WHEN** a request changes an application without a date to Applied and contains no date
- **THEN** the server refuses it, and the status and the history stay as they were

### Requirement: Status history (FR 2.10)
The system SHALL add an entry with the status and the date for every change of the
status, and one when the application is added. Entries SHALL never be changed or
removed while the application exists. The newest entry SHALL be shown first.

#### Scenario: First entry
- **WHEN** an application is added with the status Applied
- **THEN** its history has one entry, Applied, with the date of today

#### Scenario: Several changes
- **GIVEN** an application was added as Wishlist and then changed to Applied and to Interview
- **WHEN** a member opens the details
- **THEN** the history shows Interview, Applied and Wishlist, each with its date

#### Scenario: Same status again
- **WHEN** a person saves the status that the application already has
- **THEN** no entry is added

### Requirement: Progress follows the status (FR 2.12)
The progress SHALL be 0 % for Wishlist, 25 % for Applied, 50 % for Interview, 75 %
for Offer and 100 % for Accepted. The bar SHALL show the number also as text.

#### Scenario: Each step
- **WHEN** the status is Wishlist, Applied, Interview, Offer or Accepted
- **THEN** the progress is 0 %, 25 %, 50 %, 75 % or 100 %

#### Scenario: Step back
- **GIVEN** an application has the status Offer
- **WHEN** a person changes it to Applied
- **THEN** the progress is 25 %

### Requirement: Progress of Rejected and Withdrawn (FR 2.12)
Rejected and Withdrawn SHALL keep the progress of the last other status before
them. If the application never had another status, the progress SHALL be 25 %.

#### Scenario: Rejected after an interview
- **GIVEN** an application has the status Interview
- **WHEN** a person changes it to Rejected
- **THEN** the progress stays 50 %

#### Scenario: Withdrawn and then Rejected
- **GIVEN** an application changed from Offer to Withdrawn
- **WHEN** a person changes it to Rejected
- **THEN** the progress stays 75 %

#### Scenario: Last step, not the highest one
- **GIVEN** an application changed from Offer back to Applied
- **WHEN** a person changes it to Rejected
- **THEN** the progress is 25 %

#### Scenario: Added as Rejected
- **WHEN** a person adds an application directly with the status Rejected or Withdrawn
- **THEN** the progress is 25 %

#### Scenario: Wish that was withdrawn
- **GIVEN** an application has the status Wishlist
- **WHEN** a person changes it to Withdrawn
- **THEN** the progress is 0 %

### Requirement: Delete an application (FR 2.17)
An Owner or Editor SHALL be able to delete an application. The system SHALL ask
for a confirmation first. After it, the application SHALL be removed for good,
with its status history.

#### Scenario: Confirm (alternative flow 7c)
- **GIVEN** a person selected "Delete application" and the page asks "Delete this application for good? You cannot bring it back."
- **WHEN** the person selects "Delete"
- **THEN** the list opens without this application, and its data and history no longer exist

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
- **WHEN** a Viewer opens the list and the details
- **THEN** all data is visible, without "Add application", "Edit", "Change status" and "Delete application"

#### Scenario: Viewer sends a change
- **WHEN** a request by a Viewer to add, edit or delete an application or to change its status is sent directly to the server
- **THEN** the server refuses it and changes nothing

### Requirement: Speed (NFR-01, NFR-02)
A list with 500 applications SHALL be shown within 2 seconds. Saving an
application SHALL be confirmed within 2 seconds.

#### Scenario: Long list
- **GIVEN** a tracker has 500 applications, each with 5 entries in the history
- **WHEN** a member opens it
- **THEN** the list is shown within 2 seconds

### Requirement: Application pages on small screens (NFR-11)
The list, the form and the details SHALL be fully usable at a width of 360 px
without horizontal scrolling.

#### Scenario: Narrow screen with long texts
- **GIVEN** an application has a long company name and a long link, both without spaces
- **WHEN** the list, the form and the details are shown at a width of 360 px
- **THEN** everything is visible and usable without horizontal scrolling

### Requirement: Accessible fields and bars (NFR-11)
Every field SHALL have a visible label, and every error SHALL be linked to its
field. After a refused save, the first field with an error SHALL get the focus.

#### Scenario: Error in the form
- **WHEN** a person saves the form with two wrong fields
- **THEN** both show their message and the first one has the focus

#### Scenario: Screen reader
- **WHEN** a screen reader reaches a progress bar
- **THEN** it reads that it is the progress and the percentage

### Requirement: Simple English texts for applications (NFR-12)
All texts about applications SHALL be in English and SHALL use simple words.

#### Scenario: Names of the fixed values
- **WHEN** a job type or a status is shown
- **THEN** it has the name from the list, such as "Working student", and never a technical value such as "WORKING_STUDENT"
