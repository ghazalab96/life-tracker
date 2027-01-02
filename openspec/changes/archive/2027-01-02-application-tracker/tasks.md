# Tasks

Each numbered group is one small pull request with its tests. CI must be green
before it is merged. The REST contract (design D1) is fixed, so the client can be
built with stubbed answers before the server is ready.

"LS 7" means group 7 of `login-and-sessions`, "PR 5" means group 5 of
`password-reset`.

The work is split by feature:

| Feature | Who | Groups | Order |
|---------|-----|--------|-------|
| Trackers: Tracker Core and home page | Ghazal | 1, 2, 3 | 1 → 2 → 3 |
| Job applications, server: classes, tables and schema | Ali | 5 | 5 |
| Job applications, server: endpoints | Ghazal | 6, 7 | 6 → 7 |
| Job applications, client | Ali | 4, 8, 9, 10, 11 | 4 → 8 → 9 → 10 → 11 |
| Check by hand | both | 12 | after all others |

**Which groups must wait for which others?**

| Group | Must wait for | Why |
|-------|---------------|-----|
| 1 Tracker Core base | Nothing | |
| 2 Tracker endpoints and access check | 1 | Needs the classes and tables |
| 3 Home page | 4 and **LS 7** | Needs the type `Tracker`; LS 7 also edits `HomePage.tsx` |
| 4 Client base | Nothing | |
| 5 Application classes and tables | 1 | Needs `ApplicationTracker` and the table `tracker` |
| 6 List, add and details endpoints | 2 and 5 | Needs the access check |
| 7 Edit, status and delete endpoints | 6 | Same files |
| 8 List page | 4 and **LS 7** | LS 7 also edits `App.tsx` and adds `RequireSession` |
| 9, 10, 11 Form, details, status and delete | The group before | Same files |
| 12 Check by hand | 1 to 11, so also **LS 7** | |

**Other open groups:**

- LS 7 and LS 8 are both in pull request #21. Only LS 7 matters here. No group waits
  for LS 8.
- No group waits for LS 9 (check by hand).
- No group waits for `password-reset`. Its server groups (Ghazal) change only
  `account`, tests and `README.md`, and it has no migration. But **PR 5 and the groups
  8 to 11 all edit `App.tsx`**. All of them are Ali's, so build PR 5 before group 8 or
  after group 11, not at the same time.

**How both can work at the same time:** Ghazal starts with group 1 and Ali with group
4. Then Ali builds group 5 (after 1) or group 8 (after LS 7) while Ghazal builds group
2, and so on. The server groups and the client groups edit different files, so their
order can be mixed freely. Ghazal builds groups 6 and 7 while Ali builds 10 and 11.

**Who touches which files?**

| Who | Files |
|-----|-------|
| Ghazal | `server/src/tracker-core/`, `server/src/application-tracker/` (groups 1, 6 and 7), `server/src/app.module.ts`, `client/src/pages/HomePage.tsx`, `client/src/trackers/NewTracker.tsx` and `trackers.css`, and their tests |
| Ali | `server/src/application-tracker/` (group 5), `client/src/applications/`, `client/src/api/`, `client/src/trackers/tracker.ts`, `client/src/components/SelectField.tsx`, `client/src/App.tsx`, and their tests |

Nobody changes `index.css` or `server/src/account/`. Each group ticks only its own tasks
in this file.

## 1. Tracker Core base (Ghazal) [parallel with 4]

- [x] 1.1 Add the module `tracker-core` with the abstract entity `Tracker`, the entity `Membership` and the enum `Role` (D2). Verify with unit tests: `addMember` and `getRole` for each role and for a person who is no member; `canEdit` is true for Owner and Editor and false for Viewer
- [x] 1.2 Add the module `application-tracker` with the entity `ApplicationTracker`, and both modules to `app.module.ts`. Generate the migration for `tracker` and `membership`, check it by hand and delete the three `DROP NOT NULL` lines for `account`. Verify with `migration:run`, `migration:revert` and `migration:run`
- [x] 1.3 Verify the tables with e2e tests: a saved `ApplicationTracker` is read back as this class; one person cannot have two memberships in one tracker; an unknown role is refused; deleting a tracker deletes its memberships
- [x] 1.4 Add `TrackerTypes`, register `APPLICATION` in `application-tracker.module.ts`, and add `TrackerService.createTracker(owner, type, name)` and `getTrackers(user)` (D3). Verify with e2e tests: the creator is the only member and the Owner; if saving the membership fails, no tracker stays; the list has only the own trackers, oldest first; `tracker-core` imports nothing from `application-tracker`

## 2. Tracker endpoints and access check (Ghazal, after 1) [parallel with 4, 5, 8 to 11]

- [x] 2.1 Add `tracker.schema.ts` (D1, D6). Verify with unit tests: missing, empty, only spaces, 60 and 61 characters; spaces around the name are removed; unknown and not registered types
- [x] 2.2 Add `TrackerController` with `GET` and `POST /api/trackers`. Verify with e2e tests: every status and body of D1; two trackers with the same name; an Administrator gets `no_permission`; without a login `not_logged_in`; a refused request creates nothing
- [x] 2.3 Add `@TrackerAccess`, `TrackerAccessGuard`, `@CurrentTracker()` and `GET /api/trackers/:trackerId` (D4). Verify with e2e tests: each role gets the tracker with its role; no member, Administrator, unknown id, `abc` and a very large number all get the same `not_found`; a removed member is refused with the next request
- [x] 2.4 Verify the rule for changes with a small test controller: `GET` works for a Viewer; `POST`, `PUT`, `PATCH` and `DELETE` give a Viewer `no_permission` and work for Editor and Owner; a tracker of another type gives `not_found`; `@CurrentTracker()` without the guard throws

## 3. Home page (Ghazal, after 4 **and after LS 7**) [parallel with 5 to 11]

- [x] 3.1 Show the list of trackers on `HomePage.tsx`, each with a link to `/trackers/:trackerId`; keep the username and "Log out" (D7). Verify with tests: names in the order of the answer; "You have no trackers yet."; a network error shows the general message and not the empty text; `session_expired` opens the login page
- [x] 3.2 Add `NewTracker.tsx` with the button and the form. Verify with tests: an empty name and only spaces show "This field is required." and nothing is sent; 201 shows the new tracker in the list and closes the form; a field error of the server is shown next to the field; "Cancel" sends nothing; the button is disabled while the request runs; a network error keeps the text; `session_expired` opens the login page
- [x] 3.3 Check the page at 360 px width with no tracker, many trackers, a name of 60 characters without a space and the open form with an error. Verify that there is no horizontal scrolling and record the check in the pull request

## 4. Client base (Ali) [parallel with 1 and 2]

- [x] 4.1 Add `putJson` and `deleteJson`, and the codes `not_found` and `no_permission` to `request.ts` (D1, D7). Verify with unit tests for 200, 400, 403, 404 and a network error; the existing tests of `getJson` and `postJson` pass without changes
- [x] 4.2 Add `trackers/tracker.ts` with the type `Tracker` and `canEdit(role)`, and `applications/application.ts` with the types of D1 and the names of all job types and statuses. Verify with unit tests for all three roles and for every name of the spec

## 5. Application classes and tables (Ali, after 1) [parallel with 2, 3, 4, 8 to 11]

- [x] 5.1 Add the enums, `JobApplication` with `changeStatus(s)` and `getProgress()`, and `StatusChange` (D5). Verify with unit tests: the first status gives one entry; the same status adds none; each step has its percentage; every scenario of "Progress of Rejected and Withdrawn"
- [x] 5.2 Generate the migration for `job_application` and `status_change`, check it by hand and delete the three `DROP NOT NULL` lines for `account`. Verify with `migration:run`, `migration:revert` and `migration:run`, and with e2e tests: dates come back as the same text; unknown job types and statuses are refused; deleting a tracker deletes its applications, and deleting an application deletes its history
- [x] 5.3 Add `job-application.schema.ts` with all rules and texts of D1 and D6. Verify with unit tests: each message; several errors together; each limit and one more; empty optional fields become `null`; 30 February, 29 February, the years 1899 and 2101, `24:00`; `javascript:` and a link without `http`; interviews are sorted; the date rule for every status when adding and when editing

## 6. List, add and details endpoints (Ghazal, after 2 and 5) [parallel with 3, 8 to 11]

- [x] 6.1 Add `JobApplicationService.addApplication` and `JobApplicationController` with `POST /applications` (D1). Verify with e2e tests: all data, only the required data, and Wishlist without a date; the default status; the first history entry; a refused request saves nothing
- [x] 6.2 Add the list and the details endpoint. Verify with e2e tests: the order and fields of D1; only applications of this tracker; an application of another tracker, an unknown id and `abc` give `not_found`; the history is newest first
- [x] 6.3 Add `test/tracker-access.e2e-spec.ts` with the table of requests of D8 for these three endpoints. Verify that no member, Administrator and no login get no data, and that a Viewer can read and not add
- [x] 6.4 Verify with an e2e test that a list with 500 applications with 5 history entries each is answered within 2 seconds and needs the same number of queries as a list with 1 application

## 7. Edit, status and delete endpoints (Ghazal, after 6) [parallel with 3, 8 to 11]

- [x] 7.1 Add `PUT /applications/:applicationId`. Verify with e2e tests: all data is replaced; the status and the history stay, also when the body has a `status`; the date rule of D6 for each status; a refused request changes nothing
- [x] 7.2 Add `PUT /applications/:applicationId/status`. Verify with e2e tests: a change from every status to every other one; the date is required, saved or ignored as in D1; a refused request changes neither status, date nor history; the same status adds no entry; two changes at once give two entries, and the last one is the current status
- [x] 7.3 Add `deleteApplication` and `DELETE /applications/:applicationId`. Verify with e2e tests: the application and its history are gone and others stay; deleting, editing and changing the status of a deleted application give `not_found`
- [x] 7.4 Add these three endpoints to the table in `test/tracker-access.e2e-spec.ts`. Verify that only Owner and Editor can use them, and that after every refused request the application is unchanged

## 8. List page (Ali, after 4 **and after LS 7**) [parallel with 1, 2, 3, 5, 6, 7]

- [x] 8.1 Add `ProgressBar`. Verify with tests: 0, 50 and 100 %; the role, the label and the visible number
- [x] 8.2 Add `ApplicationListPage` and its route in `App.tsx`, for Users only (D7). Verify with tests: name of the tracker and all fields of the list with their names; "No applications yet."; "Add application" for Owner and Editor and not for a Viewer; `not_found`, `session_expired` and a network error; a person who is not logged in sees the login page
- [x] 8.3 Check the page at 360 px width with many applications and long names without spaces. Verify that there is no horizontal scrolling and record the check in the pull request

## 9. Form for a new application (Ali, after 8) [parallel with 2, 3, 5, 6, 7]

- [x] 9.1 Add `SelectField`, built like `TextField`. Verify with tests: the label, the values, and an error that is linked to the field
- [x] 9.2 Add `ApplicationForm` with all fields of D7, also adding and removing interviews. Verify with tests: Applied is chosen and no job type; empty required fields show "This field is required." and nothing is sent; the application date is optional only for Wishlist; an interview row that is fully empty is not sent
- [x] 9.3 Add `NewApplicationPage` and its route. Verify with tests: the body of D1; 201 opens the list; field errors appear next to their fields and the first one has the focus; a network error keeps all entered data; `no_permission` shows "You can only look at this tracker."; a Viewer who opens the address sees the same text and no form
- [x] 9.4 Check the form at 360 px width with every error and three interviews. Verify that there is no horizontal scrolling and record the check in the pull request

## 10. Details and editing (Ali, after 9) [parallel with 2, 3, 5, 6, 7]

- [x] 10.1 Add `ApplicationPage` with all data, the progress bar and the history, and its route. Verify with tests: every field; empty optional fields are left out; the history in the order of the answer; the link opens in a new tab with `rel="noopener noreferrer"`; a date is the same day in a time zone west and east of UTC; `not_found`; a Viewer sees no "Edit"
- [x] 10.2 Add `EditApplicationPage` and its route, with the same form without the status. Verify with tests: the form has the saved data; 200 opens the details with the new data; "Cancel" sends nothing; the date rule for editing of D6; `not_found` after somebody deleted the application
- [x] 10.3 Check both pages at 360 px width with long texts without spaces. Verify that there is no horizontal scrolling and record the check in the pull request

## 11. Change the status and delete (Ali, after 10) [parallel with 2, 3, 5, 6, 7]

- [x] 11.1 Add `ChangeStatus` to the details page. Verify with tests: the new status, progress and history entry are shown after 200; "When did you apply?" appears with the local date of today only for an application without a date and for Applied, Interview, Offer and Accepted; the chosen date is sent; nothing is sent before "Change status"; a network error keeps the old status; a Viewer does not see it
- [x] 11.2 Add `DeleteApplication` to the details page. Verify with tests: nothing is sent before "Delete"; "Cancel" closes the question; 200 opens the list and the back button does not return to the details; a network error shows the general message; a Viewer does not see it
- [x] 11.3 Check the page with the date question and the delete question at 360 px width. Verify that there is no horizontal scrolling and record the check in the pull request

## 12. Check server and client together (both, after 1 to 11)

- [x] 12.1 With everything running, go through UC3 flow 3b and the main flow of UC2 by hand: an empty name, "New tracker", open it, add an application with all data, open the details, change the status up to Accepted. Verify that each step shows the text of the spec, and record the results in the pull request
- [x] 12.2 Go through 4a, 4b, 7a and 7c: empty fields; Wishlist without a date and then Applied; edit; delete with "Cancel" and with "Delete". Verify the texts, the progress and the history
- [x] 12.3 Change one application from Offer back to Applied and then to Rejected, and add one directly as Rejected. Verify that both show 25 %
- [x] 12.4 Add a second User to a tracker in the table `membership`, first as `VIEWER`, then as `EDITOR`, and then delete the row. Verify that the Viewer has no buttons, the Editor can change data, and after the deletion the page shows "We could not find this page."
- [x] 12.5 As this second User, send a change directly to the server as a Viewer and a read as no member. Verify `403` and `404`, and that nothing changed
- [x] 12.6 Add 500 applications with SQL. Verify that the list is shown within 2 seconds and saving is confirmed within 2 seconds
- [ ] 12.7 Go through the main flow once in Chrome, Firefox, Safari and Edge, one of them at 360 px width. Verify that the date fields work in each
- [x] 12.8 Run `openspec validate application-tracker --strict`. Verify that it reports the change as valid

## Workflow follow-up

- Archive `register-account`, `login-and-sessions` and `password-reset` before this
  change.
