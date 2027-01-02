# Tasks

Each numbered group is one small pull request with its tests. CI must be green before it
is merged, and the app works after every group.

**One person builds everything, one group after the other, from 1 to 11.** Nothing has to
run in parallel. Only the server groups 4 and 5 do not need the groups before them, so a
second person could take them at any time.

| Group | What | Needs |
|-------|------|-------|
| 1 | Colours, font, shared parts | – |
| 2 | Frame with sidebar | 1 |
| 3 | Login, registration and the other plain pages | 2 |
| 4 | Server: more fields and numbers | – |
| 5 | Server: dates of all trackers | – |
| 6 | Overview | 2, 4, 5 |
| 7 | Tracker page with list and status menu | 2, 4 |
| 8 | Board with dragging | 7 |
| 9 | Details beside the board | 8 |
| 10 | Forms | 2 |
| 11 | Check by hand | all |

Every client group ends with a look at the changed pages in light and dark, at 360 px and
on desktop, and only with the keyboard. Record it in the pull request.

## 1. Colours, font and shared parts

- [ ] 1.1 Replace `@fontsource-variable/inter` with `@fontsource-variable/roboto` in `package.json`, `main.tsx` and `index.css`, and adjust the letter spacing (D4). Verify that `npm ci`, the tests and the build pass, that "inter" is no longer in `package.json` and the styles, and that the browser loads Roboto from our own address and nothing from Google
- [ ] 1.2 Add the colour variables of D4 to `index.css` for light and dark. Verify with `colours.test.ts`, which calculates the contrast of every pair of text and background in both modes
- [ ] 1.3 Add `buttons.css` and make buttons only as wide as their text, except in forms that need it. Verify that all existing tests pass and look at every existing page once
- [ ] 1.4 Add `Icon` and `StatusBadge`. Verify with tests: an icon is hidden from screen readers; each of the seven statuses shows its name
- [ ] 1.5 Add `Dialog` on the native `<dialog>` as dialog and as side panel, and the replacements for `showModal()`, `close()` and `matchMedia` in `test/setup.ts` (D11). Verify with tests: the name of the dialog; the close button and Escape call `onClose`; nothing is drawn while it is closed. Verify in the browser that the focus stays inside and goes back, and that nothing moves with "reduce motion"
- [ ] 1.6 Add `Toast`. Verify with tests: the message is in a live region that exists before; it disappears after a few seconds

## 2. Frame with sidebar

- [ ] 2.1 Add `PlainLayout` and use it in `App.tsx` for the pages without a sidebar and for `/admin`. Verify with the route tests in `App.test.tsx` that every address still shows its page
- [ ] 2.2 Add `AppLayout` with the sidebar from `navigation.ts`, the list of trackers, the username and "Log out", for all pages of a User (D5). Verify with tests: the order of the trackers; the open page and the open tracker are marked with `aria-current`; no trackers; the list cannot be loaded; a time-out opens the login page; an Administrator and a Visitor see no sidebar
- [ ] 2.3 Move "New tracker" into a dialog in the sidebar, and open the new tracker after saving. Verify with tests: the tracker is in the sidebar and open; an empty name; a name that is too long; "Cancel" sends nothing; time-out while saving
- [ ] 2.4 Add `PageHeader` with breadcrumb and title of the browser tab to all pages of a User, and remove the "Back to …" links that it replaces. Verify with tests for each page: the parts, which ones are links, and the title. The link on "We could not find this page." stays
- [ ] 2.5 Add the "Menu" button and the sidebar as a menu below 64 rem, with `useMediaQuery`. Verify with tests: it opens; it closes with the button, with Escape and after selecting a page
- [ ] 2.6 Add "Skip to content". Verify with a test that it is the first element that Tab reaches and that it moves the focus
- [ ] 2.7 Take the list of trackers and "Log out" out of `HomePage`. Until group 6 it shows the username, and "You have no trackers yet." if there are none. Verify with tests, and look at the menu with a name of 60 characters without spaces at 360 px

## 3. Login, registration and the other plain pages

- [ ] 3.1 Add `PasswordField` (D6). Verify with tests: hidden at first; show and hide keep the text; the name of the button follows the label and the state; the button does not send the form; the field is hidden again after sending; errors are linked to the field; `autocomplete` stays
- [ ] 3.2 Use it on `LoginPage`, and set the focus to "Username or email" when the page opens. Verify with tests: the focus, also with the time-out message; Enter sends the form from both fields; after a refused login the password is empty, hidden and has the focus
- [ ] 3.3 Use it on `RegisterPage` and `ResetPasswordPage` for both fields. Verify with tests: each button changes only its own field; all existing tests pass
- [ ] 3.4 Give the new look to login, registration, "Check your email", verification, new link, "Forgot password", new password, "Page not found" and the Administrator area. Verify by looking at each page with each message, and that no text of the specs has changed

## 4. Server: more fields and numbers

- [ ] 4.1 Add `applicationDate`, `interviewDates`, `deadline` and `location` to `ApplicationSummary` and to the query of the list (D1). Verify with e2e tests: the new fields with and without values; no other field, such as the salary, is in the list
- [ ] 4.2 Move `requireUser()` to its own file in `tracker-core`. Verify that the existing tests pass without changes
- [ ] 4.3 Add `JobApplicationService.getStatusCounts(user)` and `GET /api/applications/status-counts` (D3). Verify with e2e tests: all seven keys, also without a tracker; the sum of two trackers; as Owner, Editor and Viewer; trackers of other people are not counted; a removed member no longer counts them; Administrator `403`; without a login `401`
- [ ] 4.4 Add the new fields to the types and test data of the client. Verify that lint, tests and build of the client pass

## 5. Server: dates of all trackers

- [ ] 5.1 Add `CalendarEvent` and the abstract `Tracker.getCalendarEvents()` in `tracker-core`, the relation `applications` and the method in `ApplicationTracker` (D2). Verify with unit tests: application date, several interviews and deadline; no dates; `done` for the three closed statuses; an error if the applications are not loaded. Verify that `migration:generate` finds nothing new except the three known `DROP NOT NULL` lines, and do not keep that file
- [ ] 5.2 Let `TrackerTypes.register` take `create` and `loadEntries`, and add `JobApplicationService.loadEntries(trackers)`. Verify with e2e tests: two trackers are loaded with one query and each gets only its own applications
- [ ] 5.3 Add `CalendarService.getEvents(user, from, to)`. Verify with tests: both borders are included; the order by date, time and title; a second, made-up kind of tracker works without a change in `tracker-core`
- [ ] 5.4 Move the check of a real day to `tracker-core` and add `GET /api/calendar/events` in `CalendarController`. Verify with e2e tests: the body of D1; missing, wrong and swapped `from` and `to`; only trackers of the person, also as Viewer; a removed member; Administrator `403`; without a login `401`
- [ ] 5.5 Check that `tracker-core` imports nothing from `application-tracker`. Verify with a unit test that reads the imports of the folder

## 6. Overview

- [ ] 6.1 Add `overview/dates.ts`: greeting, next 7 days and next interview from a given "now". Verify with unit tests: 11:59, 12:00, 17:59 and 18:00; day 7 is in and day 8 is not; an interview of today before and after its time and without a time; closed applications are left out; time zones west and east of UTC; the change of the year
- [ ] 6.2 Add `OverviewPage` at `/home` in place of `HomePage`, with the coloured area: date, greeting, three numbers, next interview. Verify with tests: the example of the spec with 8, 2 and 1; "No interview planned."; the link opens the application; the time-out opens the login page
- [ ] 6.3 Add the pipeline. Verify with tests: names, numbers and total; Closed is the sum of three; 0 in a group
- [ ] 6.4 Add "Next 7 days" with `eventKinds.ts`. Verify with tests: the order; kind, company, position, tracker and time; the links; "No dates in the next 7 days."; an unknown kind has no link
- [ ] 6.5 Add the empty states and the error of D7. Verify with tests: no trackers; trackers without applications as Owner and as Viewer; a failed request shows the message and no zeros

## 7. Tracker page with list and status menu

- [ ] 7.1 Turn `ApplicationListPage` into `TrackerPage` with title, number of active applications, role, "Add application" and the bar with the five groups. Verify with tests: the numbers; a Viewer does not see "Add application"; "No applications yet."; `not_found` also loads the sidebar again
- [ ] 7.2 Add `ApplicationCard` with the date of the spec, and use it in the list. Verify with tests: the date for each status, with and without a value; the year when it is another one; long texts without spaces
- [ ] 7.3 Add `useStatusChange` and `MoveDialog` (D8) and use them in `ChangeStatus` too. Verify with tests: when which question comes; today is filled in; "Cancel" and Escape send nothing; a partly filled date; the server asks for a date; a network error; all existing tests of `ChangeStatus` pass
- [ ] 7.4 Add `StatusMenu` to the cards. Verify with tests: seven statuses and the mark at the one of now; the whole way with the keyboard; the focus goes back to the button; the same status sends nothing; a Viewer has no menu; the message "Moved to …"; the card goes back after an error

## 8. Board with dragging

- [ ] 8.1 Add the board with five columns and the choice between "Board" and "List" in the address. Verify with tests: each status is in its column; the numbers; newest first; an empty column; Closed opens and closes and shows the status on its cards; `?view=list` after loading again; on a phone the list without a choice
- [ ] 8.2 Add dragging with the native way of the browser. Verify with tests: to another column; to the own column and outside sends nothing; a card that is being saved cannot be dragged; back after an error; a Viewer cannot drag
- [ ] 8.3 Ask "How did it end?" after a drop in Closed, with the date question for Accepted if needed. Verify with tests: nothing is chosen at first; each answer; both questions in one dialog; "Cancel" and Escape leave everything as it was; a closed card dropped in Closed sends nothing
- [ ] 8.4 Try dragging in Chrome, Firefox, Safari and Edge, also to a closed column "Closed" and with a link inside the card. Record it in the pull request

## 9. Details beside the board

- [ ] 9.1 Make `ApplicationPage` a child route of `TrackerPage`, in a side panel on desktop and as a full page on a phone (D9). Verify with tests: the address opened directly; back button; close button and Escape with and without `fromTracker`; the view "List" stays; `not_found`
- [ ] 9.2 Give changes back to `TrackerPage`. Verify with tests: after a change of the status the card is in its new column; after deleting it is gone and the back button does not open it; after editing the new data is on the card
- [ ] 9.3 Add `StepBar` and the new look for data and status history. Verify with tests: the reached steps for each progress; Rejected after Interview; screen readers get which steps are reached; empty fields are left out; all texts of the specs are still there

## 10. Forms

- [ ] 10.1 Give `ApplicationForm` the three groups and two columns of D10, for adding and editing. Verify that all existing tests pass without changes of their meaning, and with a test that the order of the Tab key is the order of the fields
- [ ] 10.2 Give the same look to the interviews, the delete question and the page "You can only look at this tracker.". Verify by looking at the form with every error and three interviews at 360 px
- [ ] 10.3 Remove styles and components that nobody uses any more. Verify with a search for each class name, and that lint, tests and build pass

## 11. Check by hand

Each step in **light and dark**, at **360 px and on desktop**. Record the results in the
pull request.

- [ ] 11.1 Go through UC3 flows 3a and 3b and the main flow of UC2: first login, empty Overview, "New tracker", first application, details, all statuses up to Accepted. Verify the texts of the specs and the numbers on the Overview after each step
- [ ] 11.2 Go through UC2 flows 4a, 4b, 7a and 7c on the board and in the list, and drop cards in Closed with each answer and with "Cancel". Verify progress and history
- [ ] 11.3 Repeat 11.1 only with the keyboard, with zoom at 200 %, and once with VoiceOver. Verify that the focus is always visible and every status is read with its name
- [ ] 11.4 Check login, registration, verification, both pages for the password, "Page not found" and the Administrator area: first field, Enter, show and hide the password, every message
- [ ] 11.5 Use the app as a Viewer and as no member (table `membership`). Verify that a Viewer has no buttons, no menu and cannot drag, and that the numbers on the Overview are right
- [ ] 11.6 Add 500 applications with 2 interviews each with SQL. Verify that Overview, board and list are shown within 2 seconds and moving a card is confirmed within 2 seconds
- [ ] 11.7 Go through the main flow once in Chrome, Firefox, Safari and Edge, one of them at 360 px width. Verify that date fields, dialogs and dragging work in each. This is also the open check 12.7 of `application-tracker`
- [ ] 11.8 Compare each page with `docs/ui-mockups`. Verify that every difference is in the table of the design, and that no button is without a function
- [ ] 11.9 Run `openspec validate ui-redesign --strict`. Verify that it reports the change as valid
