# Spec Delta

## Purpose

Gives every page of the app the same frame, look and navigation, and sets the rules
for colours, keyboard use and small screens that all pages follow.

## ADDED Requirements

### Requirement: Sidebar on all pages of a User (FR 3.8, FR 3.19)
Every page of a logged-in User SHALL show a sidebar with the name of the app, the
link "Overview", the trackers of the User, "New tracker", the username and "Log
out". The entry of the open page SHALL be marked, for the eye and for screen
readers.

#### Scenario: Go to the Overview from every page
- **GIVEN** a User is on any page after the login
- **WHEN** the User selects "Overview" in the sidebar
- **THEN** the Overview opens and "Overview" is marked in the sidebar

#### Scenario: Open tracker is marked
- **WHEN** a User opens the tracker "Job hunt" or one of its applications
- **THEN** "Job hunt" is marked in the sidebar

### Requirement: Breadcrumb (FR 3.19)
Every page of a logged-in User SHALL show at the top where the person is, such as
"Trackers", "Job hunt", "Add application". Every part that has its own page, except
the open one, SHALL be a link.

#### Scenario: Back to the tracker
- **GIVEN** an Editor has the form for a new application of "Job hunt" open
- **WHEN** the Editor selects "Job hunt" in the breadcrumb
- **THEN** the page of the tracker "Job hunt" opens

### Requirement: Sidebar as a menu on small screens (NFR-11)
When there is no room for the sidebar, it SHALL be closed and a "Menu" button SHALL
open it. It SHALL close with a close button, with the Escape key, with a tap beside
it, and when a page is selected in it.

#### Scenario: Open a tracker on a phone
- **GIVEN** a User is on the Overview at a width of 360 px
- **WHEN** the User selects "Menu" and then the tracker "Job hunt"
- **THEN** the page of "Job hunt" opens and the menu is closed

#### Scenario: Close without choosing
- **GIVEN** the menu is open
- **WHEN** the person presses Escape
- **THEN** the menu closes, the page stays the same and "Menu" has the focus

### Requirement: Pages without the sidebar (FR 1.1, FR 1.8, FR 1.10)
The pages for login, registration, verification and password reset, "Page not
found" and the Administrator area SHALL have the same colours, font and fields as
the other pages. They SHALL NOT show the sidebar or anything about trackers.

#### Scenario: Visitor
- **WHEN** a Visitor opens the login page
- **THEN** it has the look of the app and shows no sidebar

#### Scenario: Administrator
- **WHEN** an Administrator opens the Administrator area
- **THEN** it shows the username and "Log out", and no trackers and no "New tracker"

### Requirement: Nothing that does not work yet (NFR-12)
The pages SHALL show only functions that exist. Every button and link SHALL do what
its text says.

#### Scenario: Functions of later changes
- **WHEN** a User looks at any page
- **THEN** there is no calendar page, notification, search, filter, setting, sharing, chore or note, also not as a disabled button

### Requirement: Light and dark (prepares FR 8.6)
All pages SHALL have light and dark colours and SHALL follow the setting of the
device, also when it changes while a page is open.

#### Scenario: Device changes to dark
- **GIVEN** a page is open in light colours
- **WHEN** the device changes to dark mode
- **THEN** the page becomes dark without loading again, and entered data stays

### Requirement: Readable colours (NFR-11)
In light and in dark colours, text SHALL have a contrast of at least 4.5 to 1, and
large text, field borders and the focus frame at least 3 to 1, as in WCAG 2.2 level
AA. This SHALL hold also where a mockup has less.

#### Scenario: Text on a coloured area
- **WHEN** text is shown on the coloured area of the Overview or on the colour of a status
- **THEN** its contrast is at least 4.5 to 1 in both colour modes

### Requirement: Status not only by colour (NFR-11)
Every status, kind of date and error SHALL be shown with its name or a text. Colour
SHALL only support it.

#### Scenario: Without colours
- **WHEN** a person looks at the board or the Overview without seeing colours
- **THEN** every status can be told apart by its name

### Requirement: Keyboard (NFR-11)
Everything that works with a mouse SHALL also work with the keyboard alone, with a
visible focus and in the order of the page. When something opens above the page, the
focus SHALL stay inside until it closes, and then go back to where it was.

#### Scenario: Skip the sidebar
- **GIVEN** a User opened a page and uses only the keyboard
- **WHEN** the User presses Tab once and then Enter
- **THEN** "Skip to content" was shown and the focus is now at the content of the page

#### Scenario: Close a dialog
- **GIVEN** a person opened a dialog with a button
- **WHEN** the person presses Escape
- **THEN** the dialog closes, nothing is saved and the button has the focus again

### Requirement: All pages at 360 px (NFR-11)
Every page SHALL be fully usable at a width of 360 px without horizontal scrolling,
in light and in dark colours.

#### Scenario: Long names
- **GIVEN** a username of 30 characters and a tracker name of 60 characters, both without spaces
- **WHEN** a page and the open menu are shown at a width of 360 px
- **THEN** both names are fully readable and nothing has to be scrolled sideways

### Requirement: Movement can be turned off (NFR-11)
When the device asks for less movement, the pages SHALL NOT slide or fade anything.

#### Scenario: Less movement
- **GIVEN** the device is set to reduce motion
- **WHEN** the menu or the details open
- **THEN** they appear at once
