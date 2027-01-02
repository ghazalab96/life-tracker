# Spec Delta

## Purpose

Shows a User after the login how all job applications are going and which dates come
next, without opening a single tracker.

## ADDED Requirements

### Requirement: Overview is the home page (FR 1.10, FR 3.12)
The home page of a User SHALL be the Overview. It SHALL greet the User by username
and show the date of today. The greeting SHALL be "Good morning" before 12:00, "Good
afternoon" before 18:00 and "Good evening" after that, in the time of the device.

#### Scenario: Greeting
- **GIVEN** it is Monday, 14 December, 19:00
- **WHEN** the User "anna_k" opens the Overview
- **THEN** it shows "Good evening, anna_k" and "Monday, 14 December"

### Requirement: Three numbers (FR 3.12)
The Overview SHALL show the number of active applications, of applications with the
status Interview and of applications with the status Offer. Active are Wishlist,
Applied, Interview and Offer.

#### Scenario: Count the applications
- **GIVEN** a User has 3 applications with Wishlist, 2 with Applied, 2 with Interview, 1 with Offer, 1 with Accepted and 1 with Rejected
- **WHEN** the User opens the Overview
- **THEN** it shows 8 active applications, 2 interviews and 1 offer

### Requirement: Pipeline by status (FR 3.12)
The Overview SHALL show how many applications are in Wishlist, Applied, Interview,
Offer and Closed, each as a bar with its name and number, and the total. Closed SHALL
be the sum of Accepted, Rejected and Withdrawn.

#### Scenario: Closed applications
- **GIVEN** a User has 1 application with Accepted, 1 with Rejected and 1 with Withdrawn
- **WHEN** the User opens the Overview
- **THEN** the pipeline shows 3 for Closed and 0 for the other four

### Requirement: Data of all application trackers (FR 2.18, NFR-05)
All numbers and dates SHALL come from all application trackers of which the User is
a member now, also as Editor or Viewer, and from no other tracker. The server SHALL
check this on every request.

#### Scenario: Two trackers
- **GIVEN** a User has one tracker with 3 applications and is a Viewer of another one with 2
- **WHEN** the User opens the Overview
- **THEN** the total is 5

#### Scenario: Tracker of another person
- **GIVEN** another person has a tracker of which the User is not a member
- **WHEN** the User opens the Overview
- **THEN** nothing of this tracker is counted or shown

#### Scenario: Administrator
- **WHEN** a request for this data is sent for an Administrator
- **THEN** the server refuses it and sends no data

### Requirement: Next interview (FR 3.13)
The Overview SHALL show the next interview of an active application with company,
position, date, and time and location if there are any. Selecting it SHALL open the
application. An interview of today SHALL count until its time, and without a time
the whole day.

#### Scenario: Interview of today is over
- **GIVEN** it is 15:00, and there is an interview today at 10:00 and one tomorrow
- **WHEN** the User opens the Overview
- **THEN** the interview of tomorrow is the next one

#### Scenario: Rejected application
- **GIVEN** the only coming interview belongs to an application with the status Rejected
- **WHEN** the User opens the Overview
- **THEN** it shows "No interview planned."

### Requirement: Next 7 days (FR 3.13)
The Overview SHALL list the application dates, interviews and deadlines of active
applications from today up to and including the same weekday of next week, in the
order of date and time. Each SHALL show its day, kind, company, position and tracker.
Selecting one SHALL open the application.

#### Scenario: First and last day
- **GIVEN** it is Monday, 14 December, and there are deadlines on 13, 14, 21 and 22 December
- **WHEN** the User opens the Overview
- **THEN** the list shows those of 14 and 21 December, each as "Deadline"

#### Scenario: Open an application
- **WHEN** the User selects a date in the list
- **THEN** the details of this application open

#### Scenario: No dates
- **WHEN** there are no dates in these days
- **THEN** the list shows "No dates in the next 7 days."

### Requirement: Same day in every time zone (FR 3.13)
"Today" SHALL be the day on the device of the User. A date SHALL be shown as the day
that was entered.

#### Scenario: Server in another time zone
- **GIVEN** it is already 15 December for the User and still 14 December for the server
- **WHEN** the User opens the Overview
- **THEN** the list starts with 15 December

### Requirement: Overview without trackers (FR 3.8, UC3 flow 3a)
For a User without a tracker, the Overview SHALL show the greeting, "You have no
trackers yet.", one sentence about what a tracker is for, and "New tracker". It SHALL
NOT show numbers or empty charts.

#### Scenario: First login (alternative flow 3a)
- **GIVEN** a User has just registered
- **WHEN** the User logs in
- **THEN** the Overview shows "You have no trackers yet." and "New tracker"
- **AND** it shows no pipeline

### Requirement: Overview without applications (FR 3.12)
When there are trackers but no applications, the Overview SHALL show "No applications
yet." instead of the numbers, the pipeline and the dates. A User who may change a
tracker SHALL also see "Add your first application", which opens the form.

#### Scenario: Empty tracker
- **GIVEN** a User is Owner of one tracker without applications
- **WHEN** the User selects "Add your first application" on the Overview
- **THEN** the form for a new application of this tracker opens

#### Scenario: Only a Viewer
- **GIVEN** a User is only a Viewer of one empty tracker
- **WHEN** the User opens the Overview
- **THEN** it shows "No applications yet." and no way to add one

### Requirement: Overview cannot be loaded (NFR-12)
When data of the Overview cannot be loaded, the page SHALL say so and SHALL NOT show
zeros or an empty state instead.

#### Scenario: Server cannot be reached
- **WHEN** the Overview opens and the server cannot be reached
- **THEN** it shows "Something went wrong. Please try again later." and no numbers

### Requirement: Speed of the Overview (NFR-01)
The Overview SHALL be shown within 2 seconds for a User with 500 applications.

#### Scenario: Many applications
- **GIVEN** a User has 500 applications, each with 2 interviews
- **WHEN** the User opens the Overview
- **THEN** all numbers and dates are shown within 2 seconds
