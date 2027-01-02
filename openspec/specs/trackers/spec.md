# trackers Specification

## Purpose

Lets a User create trackers and find them on the home page, and decides for
every tracker who may see it and who may change it.

## Requirements

### Requirement: Create a tracker (FR 3.5, UC3 flow 3b)
The home page SHALL offer "New tracker" to a User. It SHALL ask for a name and
SHALL create an application tracker with this name. Spaces around the name SHALL
be removed.

#### Scenario: New tracker (alternative flow 3b)
- **GIVEN** a User is on the home page
- **WHEN** the User selects "New tracker", enters "Job hunt" and saves
- **THEN** the tracker "Job hunt" is created and appears in the list on the home page

#### Scenario: Several trackers
- **GIVEN** a User already has an application tracker
- **WHEN** the User creates another one, also with the same name
- **THEN** both trackers are in the list

#### Scenario: Cancel
- **GIVEN** a User selected "New tracker" and entered a name
- **WHEN** the User selects "Cancel"
- **THEN** no tracker is created

### Requirement: A tracker needs a name (FR 3.7)
The system SHALL refuse a name that is empty or has only spaces, and a name with
more than 60 characters. It SHALL show an error next to the field and create
nothing.

#### Scenario: Empty name (alternative flow 3b)
- **WHEN** a User saves a new tracker with an empty name or with only spaces
- **THEN** the field shows "This field is required." and no tracker is created

#### Scenario: Name too long
- **WHEN** a User saves a new tracker with a name of 61 characters
- **THEN** the field shows "Use at most 60 characters." and no tracker is created

### Requirement: The creator is the Owner (FR 3.6)
The User who creates a tracker SHALL be its Owner. A tracker SHALL never exist
without an Owner.

#### Scenario: Role after creating
- **WHEN** a User creates a tracker
- **THEN** the User is a member of it with the role Owner
- **AND** no other person is a member

### Requirement: List of trackers on the home page (FR 3.8)
The home page SHALL list all trackers of which the User is a member, with their
names, in the order in which they were created. Selecting one SHALL open it.

#### Scenario: Open a tracker
- **GIVEN** the home page lists the application tracker "Job hunt"
- **WHEN** the User selects it
- **THEN** the list of its applications opens

#### Scenario: No tracker yet
- **GIVEN** a User is a member of no tracker
- **WHEN** the User opens the home page
- **THEN** it shows "You have no trackers yet." and "New tracker"

#### Scenario: Trackers of other people
- **GIVEN** another User has a tracker of which this User is not a member
- **WHEN** this User opens the home page
- **THEN** that tracker is not in the list

#### Scenario: The list cannot be loaded
- **WHEN** the home page opens and the server cannot be reached
- **THEN** the page shows "Something went wrong. Please try again later." and does not say that there are no trackers

### Requirement: Only members see a tracker (FR 2.18, NFR-05)
The server SHALL check on every request for a tracker, or for anything in it,
that the logged-in account is a member. For everybody else it SHALL answer in
the same way as for a tracker that does not exist.

#### Scenario: Not a member
- **GIVEN** a User knows the address of a tracker of which they are not a member
- **WHEN** the User opens it
- **THEN** the page shows "We could not find this page." and no data of the tracker

#### Scenario: Request without the page
- **WHEN** a request to read or change the data of a tracker is sent directly to the server by a User who is not a member
- **THEN** the server refuses it, sends no data and changes nothing

#### Scenario: Membership ends
- **GIVEN** a member has opened a tracker and is then no longer a member
- **WHEN** the next request for this tracker is sent
- **THEN** the server refuses it

### Requirement: A Viewer can only look (FR 2.18, NFR-05)
The server SHALL let an Owner and an Editor change the entries of a tracker, and
SHALL refuse every change by a Viewer. The pages SHALL NOT show a Viewer any
button to add, change or delete.

#### Scenario: Viewer opens a tracker
- **GIVEN** a User is a Viewer of a tracker
- **WHEN** the User opens it
- **THEN** the entries are shown without buttons to add, change or delete

#### Scenario: Viewer sends a change
- **WHEN** a request by a Viewer to change something in the tracker is sent directly to the server
- **THEN** the server refuses it and changes nothing

#### Scenario: Role changes while a page is open
- **GIVEN** an Editor has a form of a tracker open and becomes a Viewer
- **WHEN** the person saves the form
- **THEN** the page shows "You can only look at this tracker." and nothing is changed

#### Scenario: Editor
- **WHEN** an Editor adds, changes or deletes an entry
- **THEN** the change is saved as for an Owner

### Requirement: Administrators have no trackers (FR 3.5)
An Administrator SHALL NOT be able to create, see or open a tracker.

#### Scenario: Administrator sends a request
- **WHEN** a request to list, create or read trackers is sent for an Administrator
- **THEN** the server refuses it and creates nothing

### Requirement: Time-out on tracker pages (NFR-06)
When a request of a tracker page or of the home page finds that the login has
ended, the login page SHALL open as for every other inner page.

#### Scenario: Save after the time-out
- **GIVEN** the login of a User has timed out while "New tracker" was open
- **WHEN** the User saves
- **THEN** the login page opens with "Time out. Please log in again." and no tracker is created

### Requirement: Home page on small screens (NFR-11)
The home page SHALL be fully usable at a width of 360 px without horizontal
scrolling.

#### Scenario: Narrow screen
- **GIVEN** a tracker has a name of 60 characters without a space
- **WHEN** the home page is shown at a width of 360 px
- **THEN** the list, "New tracker" and "Log out" are visible and usable without horizontal scrolling

### Requirement: Simple English texts for trackers (NFR-12)
All texts about trackers SHALL be in English and SHALL use simple words.

#### Scenario: Refused request
- **WHEN** the server refuses a request because of the role
- **THEN** the page shows "You can only look at this tracker." and no technical word or code
