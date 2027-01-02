# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: List of trackers on the home page (FR 3.8)`
- TO: `### Requirement: List of trackers in the sidebar (FR 3.8)`

## MODIFIED Requirements

### Requirement: Create a tracker (FR 3.5, UC3 flow 3b)
The sidebar SHALL offer "New tracker" to a User on every page. It SHALL ask for a
name and SHALL create an application tracker with this name. Spaces around the name
SHALL be removed. After saving, the new tracker SHALL open.

#### Scenario: New tracker (alternative flow 3b)
- **GIVEN** a User is on any page after the login
- **WHEN** the User selects "New tracker", enters "Job hunt" and saves
- **THEN** the tracker "Job hunt" is created, appears in the sidebar and opens

#### Scenario: Several trackers
- **GIVEN** a User already has an application tracker
- **WHEN** the User creates another one, also with the same name
- **THEN** both trackers are in the list

#### Scenario: Cancel
- **GIVEN** a User selected "New tracker" and entered a name
- **WHEN** the User selects "Cancel"
- **THEN** no tracker is created

### Requirement: List of trackers in the sidebar (FR 3.8)
The sidebar SHALL list all trackers of which the User is a member, with their
names, in the order in which they were created. Selecting one SHALL open it.

#### Scenario: Open a tracker
- **GIVEN** the sidebar lists the application tracker "Job hunt"
- **WHEN** the User selects it
- **THEN** the page with its applications opens

#### Scenario: No tracker yet
- **GIVEN** a User is a member of no tracker
- **WHEN** the User opens the home page
- **THEN** it shows "You have no trackers yet." and "New tracker"

#### Scenario: Trackers of other people
- **GIVEN** another User has a tracker of which this User is not a member
- **WHEN** this User opens any page
- **THEN** that tracker is not in the list

#### Scenario: The list cannot be loaded
- **WHEN** a page opens and the list of trackers cannot be loaded
- **THEN** the sidebar shows "Something went wrong. Please try again later." and does not say that there are no trackers

### Requirement: Home page on small screens (NFR-11)
The home page and the menu with the trackers SHALL be fully usable at a width of
360 px without horizontal scrolling.

#### Scenario: Narrow screen
- **GIVEN** a tracker has a name of 60 characters without a space
- **WHEN** the home page is shown at a width of 360 px and the menu is opened
- **THEN** the list, "New tracker" and "Log out" are visible and usable without horizontal scrolling
