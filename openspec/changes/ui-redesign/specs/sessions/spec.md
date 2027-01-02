# Spec Delta

## MODIFIED Requirements

### Requirement: Log out (FR 1.17)
Every page of a logged-in User and the Administrator area SHALL offer a "Log out"
button. For a User it is in the sidebar. It SHALL end the login on the server and
open the first page. The old cookie SHALL NOT work any more.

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

### Requirement: Inner pages on small screens (NFR-11)
The home page and the Administrator area SHALL be fully usable at a width of 360 px
without horizontal scrolling. "Log out" of a User MAY be in the menu there.

#### Scenario: Narrow screen
- **WHEN** the home page or the Administrator area is shown at a width of 360 px
- **THEN** the heading, the text and "Log out", for a User after opening the menu, are visible and usable without horizontal scrolling
