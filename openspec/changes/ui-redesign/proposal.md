# Proposal

## Why

The app works, but every page is one narrow card in the middle of the screen, also
on a large desktop screen. It does not look like the six mockups in
`docs/ui-mockups`, and after the login a User sees only a list of names. This
change gives the whole app the look of the mockups, and adds an overview and a
board, so that a User sees at once how the applications are going.

## Use case and requirements covered

UC3 "Manage trackers, view home overview and notifications": steps 1, 3, 4 and 5,
a part of step 6, and flows 3a and 3b. UC2 "Manage job applications": the main flow
with flows 4a, 4b, 7a and 7c. They work as before, with new pages. From UC1 only
the login page, the password fields and "Log out".

| Id | Priority | Covered by |
|----|----------|------------|
| FR 1.1, 1.8, 1.16 | Must | `account-registration`, `login`, `password-reset`: show or hide the password |
| FR 1.10, 1.17 | Must | `login`, `sessions` |
| FR 2.1, 2.5, 2.9 to 2.13, 2.16 to 2.18 | Must (2.5: Should) | `job-applications` |
| FR 3.5, 3.8 | Must | `trackers` |
| FR 3.12 | Should | `overview`, as one sum of all application trackers |
| FR 3.13 | Must | `overview`, only the next 7 days and no calendar yet |
| FR 3.19 | Should | `app-layout`, without the settings |
| NFR-01, NFR-02 | Should | `job-applications`, `overview` |
| NFR-05 | Must | `overview`, `job-applications` |
| NFR-08, NFR-09 | Must | `design.md` (structure, not visible to a User) |
| NFR-11 | Should | all capabilities |
| NFR-12 | Must | `app-layout`, `overview` |

## What Changes

- Logged-in Users get a sidebar with Overview, their trackers, "New tracker", their
  name and "Log out", a top bar with a breadcrumb, and a wide content area. On a
  phone the sidebar is a menu.
- Login, registration, verification, password reset, "Page not found" and the
  Administrator area get the same look, without the tracker sidebar.
- The home page becomes the Overview: greeting, three numbers, the pipeline by
  status, the next interview and the dates of the next 7 days.
- The page of a tracker has a board and a list. Cards are moved by dragging or with
  a menu on the card.
- The details of an application open beside the board, or as a full page on a phone.
- The forms to add and edit an application get the new look.
- The login page puts the cursor into the first field. Every password field gets a
  button that shows or hides the password.
- Server: the list of applications sends more fields, and there are two new
  endpoints: the number of applications per status, and the dates of all trackers.
- The font changes from Inter to Roboto.

## Capabilities

### New Capabilities

- `app-layout`: the frame around all pages, with navigation, breadcrumb, light and
  dark colours, and the rules for contrast, keyboard and small screens.
- `overview`: the start page of a User, with the state and the next dates of all
  application trackers.

### Modified Capabilities

- `account-registration`: the password fields can show the password.
- `login`: cursor in the first field, show the password, Overview after the login.
- `password-reset`: the fields for the new password can show it.
- `sessions`: where "Log out" is, and the small screen with a menu.
- `trackers`: the list of trackers and "New tracker" are in the sidebar and no
  longer on the home page.
- `job-applications`: board and list, moving cards, details beside the board.

## Out of scope

- Calendar, notifications, search, filter and sort, settings, sharing, chores and
  notes. Nothing of them is shown, also no button that does nothing.
- A switch for light and dark (FR 8.6, 8.7). It comes with the settings.
- Response rate, average reply and the chart of sent applications.
- Turning modules on and off (FR 3.1 to 3.4), renaming and deleting a tracker.
- The order of cards inside a column cannot be changed.

## Impact

- Client: all pages and styles, new folders `layout/` and `overview/`. The addresses
  of the pages do not change.
- Server: `tracker-core` and `application-tracker`. Existing endpoints only get more
  fields. No new table and no migration.
- Dependencies: `@fontsource-variable/roboto` replaces `@fontsource-variable/inter`.
  Nothing else is added.
- The last group also does the open check 12.7 of `application-tracker` (four
  browsers, one at 360 px).
