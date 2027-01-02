# Design

## Context

This change builds on `register-account`, `login-and-sessions` and the plan of
`password-reset` (pull request #20). Their decisions stay valid. Those of the first
two are quoted as "RA D2" and "LS D6". What is there today:

- A global guard: every endpoint needs a login (LS D3). `@CurrentUser()` gives the
  `Account`, which is a `User` or an `Administrator`.
- `TrackerType` with `APPLICATION` and `CHORES` in `account.enums.ts`, because
  `User.enabledModules` uses it. No tracker tables.
- Entities are found by the name `*.entity.ts` for migrations, and by
  `TypeOrmModule.forFeature` in the app (RA D2).
- In the client, `getJson` and `postJson`, and `request.ts` with the list of known
  codes. There is no helper for `PUT` and `DELETE`.
- `RequireSession`, `LogoutButton` and the home page with the username are in pull
  request #21 (groups 7 and 8 of `login-and-sessions`), which is still open.

The requirements are in `specs/trackers` and `specs/job-applications`.

## Goals / Non-Goals

**Goals:**

- One fixed REST contract (D1), so both people can work at the same time.
- Membership and role are checked in one place, and a new endpoint cannot forget
  the check for changes by accident.
- A new kind of tracker needs a new module and no change in existing trackers.

**Non-Goals:**

- No methods, columns or classes of the HLD that nothing uses yet (see the
  deviations).
- No form or state library in the client, and no new dependency at all.
- No protection against two people who edit the same data at the same time: the
  last save wins.

## Decisions

### D1 REST contract

This contract is fixed. To change it, both must agree first.

| Method and path | Role | Body | Success |
|-----------------|------|------|---------|
| `GET /api/trackers` | any User | – | `200 { trackers: Tracker[] }` |
| `POST /api/trackers` | any User | `{ type, name }` | `201 Tracker` |
| `GET /api/trackers/:trackerId` | member | – | `200 Tracker` |
| `GET /api/trackers/:trackerId/applications` | member | – | `200 { applications: ApplicationSummary[] }` |
| `POST /api/trackers/:trackerId/applications` | Owner, Editor | `ApplicationData` and `status` | `201 Application` |
| `GET /api/trackers/:trackerId/applications/:applicationId` | member | – | `200 Application` |
| `PUT /api/trackers/:trackerId/applications/:applicationId` | Owner, Editor | `ApplicationData` | `200 Application` |
| `PUT /api/trackers/:trackerId/applications/:applicationId/status` | Owner, Editor | `{ status, applicationDate }` | `200 Application` |
| `DELETE /api/trackers/:trackerId/applications/:applicationId` | Owner, Editor | – | `200 {}` |

```ts
type Tracker = {
  id: number
  name: string
  type: 'APPLICATION'
  role: 'OWNER' | 'EDITOR' | 'VIEWER' // of the person who asks
}

type ApplicationSummary = {
  id: number
  company: string
  position: string
  jobType: JobType
  status: ApplicationStatus
  progress: number // 0, 25, 50, 75 or 100
}

type ApplicationData = {
  company: string
  position: string
  jobType: JobType
  applicationDate: string | null // 'YYYY-MM-DD'
  interviewDates: { date: string; time: string | null }[] // time: 'HH:MM'
  deadline: string | null // 'YYYY-MM-DD'
  link: string | null
  location: string | null
  contactPerson: string | null
  salary: string | null
  documents: string | null
}

type Application = ApplicationData & {
  id: number
  status: ApplicationStatus
  progress: number
  statusHistory: { status: ApplicationStatus; changedAt: string }[] // ISO time
}

type JobType =
  | 'INTERNSHIP' | 'WORKING_STUDENT' | 'PART_TIME'
  | 'FULL_TIME' | 'FREELANCE' | 'OTHER'

type ApplicationStatus =
  | 'WISHLIST' | 'APPLIED' | 'INTERVIEW' | 'OFFER'
  | 'ACCEPTED' | 'REJECTED' | 'WITHDRAWN'
```

Order: `trackers` oldest first; `applications` newest first (by `id`);
`interviewDates` by date and time, one without a time first; `statusHistory`
newest first.

Refusals:

| Answer | When |
|--------|------|
| `401 { error: "not_logged_in" }` or `{ error: "session_expired" }` | As in LS D6 |
| `403 { error: "no_permission" }` | A Viewer sends a change; an Administrator lists or creates trackers |
| `404 { error: "not_found" }` | The tracker does not exist, is of another kind, or the account is not a member; the application does not exist in this tracker; an id is not a valid number |
| `400 { errors: { <field>: string[] } }` | Wrong input, as in RA D9 |

- They are checked in this order, so a Viewer with wrong input gets `403`.
- A missing optional field, `null`, an empty text and a text with only spaces all
  mean "no value" and come back as `null` (`interviewDates`: as `[]`). Spaces
  around texts are removed.
- `status` may be missing in the `POST`; it is then `APPLIED`. The `PUT` for the
  data ignores a `status`. Unknown fields are ignored.
- `PUT` replaces all data: a field that is missing is emptied.
- `PUT .../status` uses `applicationDate` only when the application has none and
  the new status is Applied, Interview, Offer or Accepted. Then it is required,
  and a missing one gives `400 { errors: { applicationDate: [...] } }`. In every
  other case it is ignored.
- All problems of `interviewDates` are reported under this one key.

Field messages:

| Field | Limit | Text |
|-------|-------|------|
| any required field | | This field is required. |
| tracker `name` | 60 | Use at most 60 characters. |
| `company`, `position`, `location`, `contactPerson`, `salary` | 200 | Use at most 200 characters. |
| `link`, `documents` | 2000 | Use at most 2000 characters. |
| `type`, `jobType`, `status` | fixed values | Choose a value from the list. |
| dates | real days from 1900 to 2100 | Enter a valid date. |
| times | `00:00` to `23:59` | Enter a valid time. |
| `interviewDates` without a date | | Enter a date for every interview. |
| `interviewDates` | 20 | Add at most 20 interviews. |
| `link` | `http://` or `https://` | Enter a link that starts with http:// or https://. |

### D2 Tracker Core: classes and tables

`Tracker` is abstract and uses single-table inheritance, like `Account` (RA D3).
`ApplicationTracker` is a `@ChildEntity(TrackerType.APPLICATION)` in the module
`application-tracker`.

Table `tracker`:

| Column | Type | Notes |
|--------|------|-------|
| `id` | integer, primary key | identity |
| `type` | varchar | discriminator |
| `name` | varchar(60) | |
| `created_at` | timestamptz | default `now()`; the order of the list |

Table `membership`:

| Column | Type | Notes |
|--------|------|-------|
| `tracker_id` | integer | FK to `tracker`, `ON DELETE CASCADE` |
| `user_id` | integer | FK to `account`, `ON DELETE CASCADE`, indexed |
| `role` | varchar | `OWNER`, `EDITOR` or `VIEWER`, with a `CHECK` |

The primary key is (`tracker_id`, `user_id`), so a person has one role per tracker.

Methods from the HLD: `Tracker.addMember(u, r)`, `Tracker.getRole(u)` and
`Membership.canEdit()` (true for Owner and Editor). They work on the loaded
memberships of the object; the caller saves.

Alternative considered: one table per kind of tracker. Rejected, because then
`membership` could not have one foreign key, and the home page would have to ask
every module.

### D3 How a new kind of tracker is added

`tracker-core` must not import a tracker module. So each module registers its
class when the app starts:

```ts
// application-tracker.module.ts
onModuleInit() {
  this.trackerTypes.register(TrackerType.APPLICATION, () => new ApplicationTracker())
}
```

`TrackerTypes` is a small injectable list in `tracker-core`.
`TrackerService.createTracker(owner, type, name)` asks it for a new object, calls
`addMember(owner, Role.OWNER)` and saves both in one transaction. A type that
nobody registered, such as `CHORES` today, gives "Choose a value from the list."

The chores tracker later needs its own module, its entry in `app.module.ts` and its
own migration. No file of `application-tracker` changes (NFR-08), and the
endpoints, the membership and the access check exist once (NFR-09).

Alternative considered: an endpoint for creating in every module. Rejected, because
each module would repeat the name rule and the Owner.

### D4 One access check for all tracker requests

`@TrackerAccess(type?)` in `tracker-core` is set on a controller **class** whose
path contains `:trackerId`. It adds `TrackerAccessGuard`, which:

1. Reads the account that the global guard found. An `Administrator` is never a
   member, so the answer is `not_found`.
2. Loads the tracker with the membership of this account. No tracker, no
   membership, or another type than the given one: `404 not_found`.
3. If the method is not `GET`, asks `canEdit()`. If it is false:
   `403 no_permission`.
4. Puts the tracker into the request. Handlers get it with `@CurrentTracker()`.

The rule "everything except `GET` is a change" means that a new endpoint is closed
for a Viewer without any extra work. Endpoints that only an Owner may use come with
sharing and will need an addition.

The role is read from the database on every request and never stored in the login,
so a removed member loses access at once.

`GET` and `POST /api/trackers` have no `:trackerId`. `TrackerController` checks
there that the account is a `User`, otherwise `403 no_permission`.

Everybody who is not a member gets `404`, not `403`, so nobody can find out which
trackers exist.

Alternatives considered: `@nestjs/authorization` is the package of NestJS for
permissions. Here there is one rule with three roles, and the HLD already puts it
in `getRole` and `canEdit`, so the package would be a second layer for the same
thing. A check inside each service method is easy to forget.

### D5 Application tracker: classes and tables

Table `job_application`:

| Column | Type | Notes |
|--------|------|-------|
| `id` | integer, primary key | identity |
| `tracker_id` | integer | FK to `tracker`, `ON DELETE CASCADE`, indexed |
| `company`, `position` | varchar(200) | |
| `job_type`, `status` | varchar | with a `CHECK` on the fixed values |
| `application_date`, `deadline` | date null | |
| `interview_dates` | jsonb | default `[]`, list of `{ date, time }` |
| `location`, `contact_person`, `salary` | varchar(200) null | |
| `link`, `documents` | varchar(2000) null | |

Table `status_change`: `id` (integer identity, primary key), `application_id`
(integer, FK to `job_application`, `ON DELETE CASCADE`, indexed), `status` (varchar
with the same `CHECK`) and `changed_at` (timestamptz).

- **Dates are texts** (`'2026-12-19'`) in the entity, the contract and the client,
  never a `Date` object. A `Date` has a time zone and could show the day before.
  Interview times are the local time that the person typed.
- **Interviews are one `jsonb` column.** They are always read and saved together
  with the application. The server sorts them before saving. A table of its own
  would need a class that the HLD does not have, and the calendar will read them
  through `getCalendarEvents()` of the tracker anyway.
- **`status` is also a column**, next to the history, because the HLD has it and
  search and filter will need it. Only `changeStatus` writes it.

Rules in `JobApplication`, tested without a database:

- `changeStatus(s)`: if `s` is the current status, nothing happens. Otherwise it
  sets the status and adds a `StatusChange` with the time of now. A new application
  has no status yet, so adding one uses the same method for the first entry.
- `getProgress()`: goes through the history from the newest entry and takes the
  first status that is not Rejected or Withdrawn. If there is none, it returns 25.

The progress is not stored, so it can never differ from the history. It needs the
loaded history, in the order of `id`.

`JobApplicationService` does the work with the database:

- `addApplication(tracker, ...)` and `deleteApplication(tracker, id)` have their
  names from the HLD. Every method gets the tracker from `@CurrentTracker()` and
  searches with `tracker_id` **and** `id`, so an application of another tracker is
  not found.
- Editing and changing the status lock the row of the application in a transaction,
  because both read the status or the date before they write. So two changes at
  once give two correct entries.
- The list loads the applications with one query and all their histories with a
  second one, not one query per application (NFR-01).

### D6 Input rules

Zod schemas on the server, like RA D6: `tracker.schema.ts` in `tracker-core` and
`job-application.schema.ts` in `application-tracker`. The client checks only the
empty required fields, and shows the messages of the server for everything else.
The form also refuses a date or time that is only partly filled in (`badInput` of
the browser) with the text of D1, because its value is empty and the server could
not notice it.

| Status | Date when adding | Date when editing | Date when changing to it |
|--------|------------------|-------------------|--------------------------|
| Wishlist | optional | optional | not asked |
| Applied, Interview, Offer, Accepted | required | required | asked if empty |
| Rejected, Withdrawn | required | optional | not asked |

### D7 Client

Everything about one feature is in its own folder, with its own CSS file, so the two
people do not edit the same files. `index.css` does not change.

| File in `client/src` | Use | Who |
|----------------------|-----|-----|
| `api/request.ts`, `putJson.ts`, `deleteJson.ts` | Codes `not_found` and `no_permission`; two new helpers | Ali |
| `trackers/tracker.ts` | Type `Tracker` of D1 and `canEdit(role)` | Ali |
| `pages/HomePage.tsx` | List of trackers | Ghazal |
| `trackers/NewTracker.tsx`, `trackers/trackers.css` | Button and form for a new tracker | Ghazal |
| `applications/application.ts` | Types of D1, the names of job types and statuses | Ali |
| `applications/ApplicationListPage.tsx` | `/trackers/:trackerId` | Ali |
| `applications/NewApplicationPage.tsx` | `/trackers/:trackerId/applications/new` | Ali |
| `applications/ApplicationPage.tsx` | `/trackers/:trackerId/applications/:applicationId` | Ali |
| `applications/EditApplicationPage.tsx` | `/trackers/:trackerId/applications/:applicationId/edit` | Ali |
| `applications/` `ApplicationForm`, `ChangeStatus`, `DeleteApplication`, `ProgressBar` `.tsx`, `applications.css` | Parts of these pages | Ali |
| `components/SelectField.tsx` | Labelled list, built like `TextField` | Ali |
| `App.tsx` | The four new routes, inside `RequireSession` for a User | Ali |

- The home page keeps "You are logged in as …" and "Log out" from pull
  request #21.
- The list page loads the tracker (name and role) and its applications at the same
  time. The details page does the same with the tracker and the application.
- `canEdit(role)` only hides buttons. The server decides.
- Every page sends `error` codes to `toLogin` first (LS D8). Then `not_found` shows
  "We could not find this page." with a link to the home page, and `no_permission`
  shows "You can only look at this tracker."
- **Application date in the form:** the field is always visible. For Wishlist its
  label says "Application date (optional)".
- **Changing the status:** a list with the current status and the button "Change
  status". When a date is needed, the field "When did you apply?" appears under the
  list with the local date of today. Nothing is saved before the button is
  selected.
- **Deleting:** "Delete application" shows the question and the buttons "Delete"
  and "Cancel" in the page and moves the focus there. After deleting, the list
  replaces the history entry, so the back button does not open a deleted
  application.
- Buttons are disabled while a request runs, so nothing is saved twice.
- `ProgressBar` has `role="progressbar"`, the label "Progress" and the number as
  visible text.
- A link opens in a new tab with `rel="noopener noreferrer"`.

Texts:

| Place | Text |
|-------|------|
| Home page | Your trackers / You have no trackers yet. / New tracker |
| Form for a new tracker | Name / Save / Cancel |
| List page | Add application / No applications yet. |
| Form | Company, Position, Job type, Status, Application date, Interviews, Add interview, Remove, Date, Time (optional), Deadline, Link, Location, Contact person, Salary, Documents / Save / Cancel |
| Job type, nothing chosen | Please choose |
| Help text for documents | Write only the names, for example "CV v3, cover letter". |
| Details page | Edit / Change status / Status history / Progress / Delete application |
| Date question | When did you apply? |
| Delete question | Delete this application for good? You cannot bring it back. / Delete / Cancel |
| Back links | Back to home / Back to the list |
| `not_found` | We could not find this page. |
| `no_permission` | You can only look at this tracker. |
| anything else | Something went wrong. Please try again later. |

### D8 Tests

- Server unit tests: `getRole`, `canEdit`, `changeStatus`, `getProgress` and the
  schemas.
- Server e2e tests on the real test database. They start a session directly, as
  `session.e2e-spec.ts` does. Members with the role Editor and Viewer are written
  into `membership`, because there is no page for it yet.
- For NFR-05, one table of requests runs every endpoint as no member, Viewer,
  Editor, Owner, Administrator and without a login.
- Client tests stub `fetch` with the answers of D1.

### Deviations from the SRS and HLD

| What | SRS/HLD | This design | Why |
|------|---------|-------------|-----|
| Methods of `Tracker` | `getCalendarEvents`, `exportData`, `importData`, `removeMember`, `transferOwnership`, `leave` | Not built yet | Decided: no empty methods. Each comes with its feature |
| `ApplicationTracker.search`, `JobApplication.addNote`, class `Note` | in the HLD | Not built yet | Next change |
| `Membership.showInCalendar`, `joinedAt`, `changeRole`; `JobApplication.lastUpdated` | in the HLD | Not built yet | Only the calendar, sharing and the 14-day reminder use them. Their migrations can fill old rows with `true`, `tracker.created_at` and the newest status change |
| `addApplication(a)`, `deleteApplication(id)` | methods of `ApplicationTracker` | Same names in `JobApplicationService`, with the tracker as first parameter | An entity cannot reach the database; loading 500 applications to add one would be slow |
| `User.getTrackers()` | method of `User` | `TrackerService.getTrackers(user)` | `account` would depend on `tracker-core`, which already depends on `account` |
| `getRole(u)` | returns a `Role` | Returns `undefined` for a person who is no member | Needed for the access check |
| New helper classes | not in the HLD | `TrackerService`, `TrackerTypes`, `TrackerAccessGuard`, `TrackerController`, `JobApplicationService`, `JobApplicationController` | Needed by NestJS and for NFR-08 |
| `interviewDates` | `List<Date>` | List of a date and an optional time | Decided; the UI mockup shows a time |
| Dates | type `Date` | Text `YYYY-MM-DD` | A day has no time zone |
| Ask for the date | FR 2.5: Wishlist → Applied | Also for Interview, Offer and Accepted, and only if no date is saved | Decided |
| Application date required | UC2 4a: always, except for Wishlist | Also optional after Wishlist → Rejected or Withdrawn, and when editing these | Follows from the decision not to ask for these two |
| Progress without an earlier step | not defined | 25 % | Decided |
| "Last step reached" | can be read in two ways | The last step, not the highest one | Decided |
| Modules on the home page | FR 3.2, 3.3, 3.8: only modules that are turned on, each in a section | One list with all trackers; `enabledModules` is not read or changed | Modules are out of scope. The change that adds them must turn a module on for everybody who already has a tracker of it |
| List or board | The mockup has a board | Simple list | Decided |
| Limits for lengths and interviews | not defined | D1 | The database needs a limit |

## Risks / Trade-offs

- [A new controller forgets `@TrackerAccess`] → `@CurrentTracker()` throws without
  the guard, and every handler needs the tracker. The table of requests in the tests
  gets a line for each new endpoint.
- [A Viewer can only be tested with data written by hand] → Accepted until sharing is
  built. The last group does this too.
- [Two Editors edit the same application: the last save wins] → Accepted for now.
  The status history is not affected.
- [Deleting an account also deletes its memberships, so a tracker could stay without
  an Owner] → Nobody can delete an account yet. UC8 must handle this (flows 6b and
  6c).
- [The next generated migration tries to remove the `NOT NULL` of three columns of
  `account`, as known from RA] → Delete these lines by hand; an existing test fails
  if someone forgets.
- [Both people need `application-tracker.module.ts`] → Group 1 creates it. After that
  only Ali changes it, and the other server groups wait for group 1.
- [A link on the home page leads to "Page not found" until the list page is merged] →
  Accepted for a few days. `main` is not deployed.

## Migration Plan

1. Merge the groups in the order of `tasks.md`.
2. After pulling groups 1 and 5, run `npm run migration:run` in `server/`.
3. Rollback: `npm run migration:revert` twice removes the four tables **and all
   trackers and applications in them**. Accounts and logins are not touched.
