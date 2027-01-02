# Design

## Context

Decisions of the archived changes stay valid. Those of `application-tracker` are
quoted as "AT D1". What matters here:

- `App.tsx` puts all routes into one `.card` of 28 rem. `index.css` has the colours of
  the mockups and makes every button as wide as its container.
- `RequireSession` asks for the session on every navigation and gives `SessionInfo`
  (`username`, `role`) to its pages.
- `GET .../applications` sends only six fields. Nothing counts applications or reads
  dates of several trackers.
- Trackers are entities. They cannot reach the database (AT, deviations).
- `tracker-core` must not import a tracker module. `TrackerTypes` is the place where
  modules register themselves (AT D3).
- The tests of the client run in jsdom 31. It has no `showModal()` of `<dialog>`, no
  `matchMedia` and no `DataTransfer`.

The mockups are in `docs/ui-mockups`. They are the goal for the look. The specs win
where they differ, see "Differences from the mockups".

## Goals / Non-Goals

**Goals:**

- One frame, one set of colours and one set of shared parts, so a later page such as
  the calendar needs no new design.
- The Overview works for every kind of tracker, without `tracker-core` knowing one.
- The app works after every group, and every group is small.

**Non-Goals:**

- No component library, no CSS framework, no state library, no library for dragging.
- No live update when another member changes something.
- No own order of cards in a column.

## Decisions

### D1 REST contract

Only additions. Errors are as in AT D1.

| Method and path | Role | Success |
|-----------------|------|---------|
| `GET /api/trackers/:trackerId/applications` | member | as today, with more fields |
| `GET /api/applications/status-counts` | any User | `200 { statusCounts: Record<ApplicationStatus, number> }` |
| `GET /api/calendar/events?from=YYYY-MM-DD&to=YYYY-MM-DD` | any User | `200 { events: CalendarEvent[] }` |

```ts
type ApplicationSummary = {
  // as today: id, company, position, jobType, status, progress
  applicationDate: string | null
  interviewDates: { date: string; time: string | null }[]
  deadline: string | null
  location: string | null
}

type CalendarEvent = {
  date: string // 'YYYY-MM-DD'
  time: string | null // 'HH:MM'
  kind: string // today 'APPLICATION_DATE' | 'INTERVIEW' | 'DEADLINE'
  title: string // the company
  details: string | null // the position
  location: string | null
  done: boolean // the entry is finished: Accepted, Rejected or Withdrawn
  trackerId: number
  trackerName: string
  entryId: number // the application
}
```

- `statusCounts` always has all seven keys, also with 0. It is the sum of all
  application trackers of which the person is a member.
- `events` has the dates of all trackers of the person, both days included, ordered by
  date, then time (none first), then title. The same application can appear several
  times.
- `from` and `to` are required. A missing one gives `400` with "This field is
  required.", a wrong one with "Enter a valid date." (1900 to 2100, as in AT D1). `from`
  after `to` gives an empty list.
  The check of a real day moves from `job-application.schema.ts` to `tracker-core`,
  because both modules use it then.
- An Administrator gets `403 { error: "no_permission" }` on both.
- The client sends its own "today". The server never asks what day it is, so its time
  zone does not matter.

The Overview sends **one** request with `to=2100-12-31` and takes from it the next 7 days
and the next interview. There are few dates in the future, so the answer is small.

Alternative considered: one endpoint `GET /api/overview`. Rejected: it would have to
know applications **and** all trackers, so it would belong to no module. Two small
endpoints each stay in their own module, and the calendar page can use the second one
later without a change.

### D2 Dates: `CalendarService` in tracker-core

Names from the HLD (Figure 2 and 6):

- `CalendarService.getEvents(user, from, to)` in `tracker-core` gets the trackers with
  `TrackerService.getTrackers(user)`, loads their entries, calls `getCalendarEvents()`
  on each, and filters and sorts.
- `Tracker.getCalendarEvents(): CalendarEvent[]` becomes abstract.
  `ApplicationTracker` implements it from its loaded `applications`, just like
  `getRole()` works on the loaded memberships.
- `CalendarController` has `GET /api/calendar/events`.

An entity cannot load its entries. So each module registers one function more:

```ts
// application-tracker.module.ts
this.trackerTypes.register(TrackerType.APPLICATION, {
  create: () => new ApplicationTracker(),
  loadEntries: (trackers) => this.jobApplicationService.loadEntries(trackers),
})
```

`CalendarService` groups the trackers by type and calls `loadEntries` once per type.
`loadEntries` uses one query for all trackers of its type and loads only the columns
that are needed. So `tracker-core` still knows no module, and the chores tracker later
registers itself in the same way (NFR-08, NFR-09).

`ApplicationTracker` gets the relation `applications` (`@OneToMany`, **without**
cascade). It is the other side of an existing foreign key, so there is no migration.
`getCalendarEvents()` throws if the applications are not loaded, so a forgotten load is
no silent empty list.

`done` is not "hidden" on the server. FR 3.13 wants all dates in the later calendar,
and only the Overview leaves out finished entries.

Alternative considered: modules register only a function `getEvents(trackerIds)`. It is
shorter, but `getCalendarEvents()` of the HLD would not exist.

### D3 Numbers: in the application module

Statuses belong to applications, so `status-counts` is in `application-tracker`:
`ApplicationCountsController` and `JobApplicationService.getStatusCounts(user)`. It gets
the trackers from `TrackerService.getTrackers(user)`, keeps the `ApplicationTracker`s and
counts with one `GROUP BY` query over their ids. This is also the access check: only
trackers with a membership are counted.

`requireUser()` moves from `tracker.controller.ts` to its own file in `tracker-core`,
because three controllers use it then.

"Active" and "Closed" are sums that only the pages need. The client makes them, in
`applications/application.ts`, for the Overview and the board together.

### D4 Colours, font and shared parts

**Font:** Roboto instead of Inter, decided on 2 January 2027. `main.tsx` imports
`@fontsource-variable/roboto/wght.css`, and `index.css` uses `'Roboto Variable'`. The
package `@fontsource-variable/inter` is removed. The font is served by our own server,
so no data goes to Google, and the browser loads only the needed alphabets. Roboto is a
little narrower than Inter, so the sizes of the mockups still fit. The negative letter
spacing of the headings was made for Inter and is reduced to -0.01em.

**Colours:** CSS variables in `index.css`, light first, dark in
`@media (prefers-color-scheme: dark)`, as today. New groups of variables: sidebar,
coloured area, and one colour per status.

| Status | Colour | Text on it | Contrast |
|--------|--------|-----------|----------|
| Wishlist | `#ecc8af` | `#1f262d` | over 9 |
| Applied | `#e7ad99` | `#1f262d` | over 7 |
| Interview | `#ce796b` | `#1f262d` | 4.8 |
| Offer | `#c18c5d` | `#1f262d` | 5.2 |
| Closed | `#aeb8c2` | `#1f262d` | over 7 |

They are the same in light and dark. Corrections to the mockups, all calculated:

- The text on status colours is `#1f262d`. The mockup colour `#232b33` has only 4.49 on
  the Interview colour.
- White text on the coral end of the coloured area has 3.2. So text stands only on the
  slate part, and "Next interview" has its own dark box. On a phone the area is slate
  only.
- "New tracker" in the light sidebar is too pale in the mockup. It gets the colour of
  the other entries.
- Most status colours have less than 3 to 1 against white. So a bar never stands alone:
  its name and number are always beside it, in the normal text colour.

**Shared parts** in `components/`:

| File | Use |
|------|-----|
| `Icon.tsx` | The few line icons as inline SVG, hidden from screen readers |
| `Dialog.tsx` | Dialog, side panel and phone menu, on the native `<dialog>` |
| `PasswordField.tsx` | `TextField` with the button to show the password |
| `StatusBadge.tsx` | Name of a status on its colour |
| `Toast.tsx` | Short message such as "Moved to Interview", read by screen readers |
| `buttons.css` | `.button`, `.button-secondary`, `.button-danger`, `.icon-button` |

Buttons are only as wide as their text from now on. Forms that need a wide button say
so.

`<dialog>` with `showModal()` already keeps the focus inside, closes on Escape, makes the
rest of the page inactive and gives the focus back. Writing this by hand is a common
source of mistakes.

### D5 Frame and routes

```text
App
├─ PlainLayout             login, register, verify, reset, not found
├─ RequireSession ADMINISTRATOR
│  └─ PlainLayout          /admin
└─ RequireSession USER
   └─ AppLayout            sidebar; loads GET /api/trackers once
      ├─ /home                                           OverviewPage
      ├─ /trackers/:trackerId                            TrackerPage
      │  └─ applications/:applicationId                  ApplicationPage
      ├─ /trackers/:trackerId/applications/new           NewApplicationPage
      └─ /trackers/:trackerId/applications/:id/edit      EditApplicationPage
```

- No address changes, so old bookmarks work. `/home` stays the address of the Overview.
- `AppLayout` gives its pages with the outlet context: the session, the trackers with
  their loading state, and `reloadTrackers()`. A page that gets `not_found` for a
  tracker calls it, so a tracker that is gone leaves the sidebar.
- **Adding pages later:** the sidebar is drawn from the list `layout/navigation.ts`
  (text, icon, address). Calendar or Settings are one line there and one route. The top
  bar has a free place on the right for search and notifications. Nothing is prepared
  on the screen.
- Each page starts with `<PageHeader breadcrumb={[...]}>`. It draws the top bar with the
  "Menu" button and sets the title of the browser tab. First parts such as "Trackers"
  have no page of their own and are plain text.
- The sidebar shows initials and the username. "New tracker" opens a dialog with the
  form of today. After saving, the new tracker opens: the next step is always to add an
  application.
- "Skip to content" is the first thing that Tab reaches.

Widths: the sidebar is a menu below 64 rem. The board is replaced by the list, and the
side panel by a full page, below 48 rem. Between the two, the board may scroll inside
its own area. `useMediaQuery` decides which one is drawn, because drawing both would
double every menu and every name for screen readers.

### D6 Login and passwords

- `PasswordField` has a button inside the field with the name "Show password" or "Hide
  password". For other fields it uses their label: "Show confirm password", "Show new
  password". The button has `type="button"` and changes only the type of the input, so
  the text and `autocomplete` stay.
- When the form is sent, the field hides the password again. Otherwise it could stay
  readable on the screen, and some browsers save a readable field in their history of
  entered texts.
- Edge has its own button in password fields. CSS hides it, so there are not two.
- The login page sets the focus once when it opens, with a ref. On a phone this can open
  the keyboard; accepted, because a person on this page wants to type.

### D7 Overview

`overview/OverviewPage.tsx` loads `status-counts` and `calendar/events` at the same time
and gets the trackers from `AppLayout`. Times and days are worked out in
`overview/dates.ts` from a given "now", so they can be tested without waiting.

| State | What is shown |
|-------|---------------|
| No trackers | Greeting, "You have no trackers yet.", "Create one to collect your job applications and see here what comes next.", "New tracker" |
| Trackers, total 0 | Greeting, "No applications yet.", "Add your first application" for the first tracker that the person may change |
| Applications | Coloured area with date, greeting, three numbers and next interview; below it "Application pipeline" and "Next 7 days" |
| A request fails | Greeting and "Something went wrong. Please try again later." |

`overview/eventKinds.ts` gives each `kind` its name and its address, for example
`INTERVIEW` → "Interview" → `/trackers/7/applications/12`. An unknown kind is shown
without a link, so a new server and an old page still work together.

The pipeline is drawn with CSS: a list with name, bar and number. The longest bar belongs
to the largest number.

### D8 Board, list and moving cards

`TrackerPage` loads the tracker and its applications, as `ApplicationListPage` does
today, and keeps them for both views. The view is in the address (`?view=list`), so it
stays after loading again and with the back button. Links to the details keep it.

**Above both views** is a bar with the five groups and their numbers, as in the mockup.
**The column Closed** is narrow at first and opens with a button. Cards can be dropped on
it in both states.

**Dragging: native drag and drop of the browser, no library.**

| Option | For | Against |
|--------|-----|---------|
| Native HTML drag and drop | Nothing to install; enough for "card to column" | No touch on most phones, no keyboard, plain look while dragging |
| `@dnd-kit` | Mouse, touch and keyboard; good look | New packages and ideas to learn; we would use a small part |
| `@atlaskit/pragmatic-drag-and-drop` | Small, built on the native way | Also no keyboard; a menu is still needed |
| Own code with pointer events | Full control, also touch | Scrolling, hit tests and cancelling by hand |

The status menu is decided anyway and covers keyboard and touch. So the weak points of
the native way do not matter here. If sorting inside a column comes later, we look at
`@dnd-kit` again.

- The id of the dragged card is in the state of the board and not only in
  `dataTransfer`, so tests can use it. `dataTransfer.setData` is still called, because
  Firefox needs it.
- The link in a card has `draggable={false}`. Otherwise the browser drags the address.
- **One way to change a status:** `useStatusChange` is used by dragging, by the menu and
  by the details. It decides if a question is needed, sends `PUT .../status` and gives
  back the application.
- Without a question, the card moves at once and cannot be moved again until the answer is
  there. If saving fails, it goes back and the message is shown. With a question, it
  moves only after the person confirmed.
- `MoveDialog` shows "How did it end?", "When did you apply?" or both. The rule
  `needsApplicationDate` and the check of the date are the ones of today.
- If the server still asks for a date, because somebody else removed it, the dialog opens
  with the message of the server.

`StatusMenu` is a button with the name "Change status of Bluepeak" that opens a list of
seven buttons. It is not a `<select>`: some browsers would save every status that a person
passes with the arrow keys. The list is drawn only while it is open, because of 500
cards.

Dates on cards follow the table in the spec and are short ("Interview 17 Dec"). They get
the year when it is not the year of today.

### D9 Details

`ApplicationPage` becomes a child route of `TrackerPage`:

- **Desktop:** `TrackerPage` stays visible and the details are in `Dialog` at the right
  side.
- **Phone:** `TrackerPage` draws only the details, as a normal page with breadcrumb.
- A link from the board adds the state `fromTracker`. Closing then goes one step back in
  the history. Without this state, for example after loading a saved address, closing
  replaces the address. So the back button never opens closed details again.
- Editing stays a full page with its own address. The way there and back uses `replace`
  as today and passes `fromTracker` on.
- After a change, the details give the new application to `TrackerPage`, which updates the
  card without loading everything again. After deleting, the card is removed.
- `StepBar` shows the five steps as an ordered list. The reached steps come from
  `progress`, so a rejected application shows its last step. `ProgressBar` with the
  number stays below it.

### D10 Forms

The fields, their order and all checks stay. New are the look and the groups: "Job"
(company, position, job type, status), "Dates" (application date, interviews, deadline)
and "More" (the rest). On a wide screen short fields stand in two columns. The order on
the screen is the order of the Tab key.

### D11 Tests

- `src/test/setup.ts` gets small replacements for `showModal()`, `close()` and
  `matchMedia`. A helper sets the width, so a test can choose phone or desktop.
- Dragging is tested with `fireEvent.dragStart`, `dragOver` and `drop`.
- jsdom does not know real focus handling in `<dialog>`, layout or colours. These are
  checked in the browser in every group and again in the last one.
- Contrast is tested in `colours.test.ts`: it reads `index.css` and calculates the pairs
  of text and background for light and dark.
- Server: `getCalendarEvents()` and the filter in unit tests; both new endpoints in e2e
  tests, also as no member, Viewer, Administrator and without a login (NFR-05).

### Differences from the mockups

| Mockup | This design | Why |
|--------|-------------|-----|
| Inter | Roboto | Decided |
| Calendar, Notifications, Search, Settings, Share, Filter, chores, notes, picture of the person in the top bar | Left out | Not built yet, or a button without a function |
| "..." on every column | Left out | It would have no function |
| "Shared with me" and numbers in the sidebar | One list with names | Sharing is not built; the numbers would need a request on every page |
| Email under the name | Only the username | The session does not send the email (NFR-07); it comes with the profile |
| Hybrid, On-site, "20 h" on cards | Location and job type | Such fields do not exist |
| "Saved 9 Dec", "by you" | Left out | The data is not in the list, or not stored |
| Progress 60 % and five filled pieces | 0, 25, 50, 75, 100 % | FR 2.12 |
| "This week" | "Next 7 days" | The mockup itself shows Monday to Monday; decided |
| Response rate, average reply, applications sent | Left out | Decided |

### Deviations from the SRS and HLD

| What | SRS/HLD | This design | Why |
|------|---------|-------------|-----|
| Home page | Called "Home", with modules, calendar and notifications (UC3, FR 3.3, 3.8) | Called "Overview", without them; trackers are in the sidebar and not in sections per module | Decided; modules, calendar and notifications are later changes |
| Empty home page | Flow 1b: message and "Choose modules" | "You have no trackers yet." and "New tracker" (flow 3a) | Modules are not built |
| Summary of each tracker | FR 3.12: one per tracker | One sum of all application trackers | Decided |
| Dates | FR 3.13: in a calendar, for the ticked trackers | A list of the next 7 days, for all trackers | The calendar and `showInCalendar` are not built. FR 3.14: all trackers are ticked at first, so the result is the same |
| Finished applications | FR 3.13: all dates | Overview without Accepted, Rejected and Withdrawn; the endpoint sends them with `done` | An interview of a rejected application would mislead |
| After "New tracker" | Flow 3b: it is shown in the list | It is shown in the list and opens | Saves a step |
| `CalendarEvent` | `date`, `title`, `trackerName` | More fields, see D1; `date` is a text | The Overview shows them and links to the entry |
| `getCalendarEvents()` | No condition | Needs loaded entries; `loadEntries` in `TrackerTypes` | An entity cannot reach the database |
| `getTrackers()` in Figure 6 | Method of `User` | `TrackerService.getTrackers(user)` | As in AT |
| `exportData()`, `importData()` | Abstract methods of `Tracker` | Not built yet | No empty methods, as in AT |
| New classes | Not in the HLD | `CalendarController`, `ApplicationCountsController` | NestJS needs them |
| Ask for the date | FR 2.5: Wishlist to Applied | Also for Interview, Offer and Accepted | As in AT |
| Logic in the client | HLD 3.1: the Web Client "contains no business logic" | The client adds up "active" and "closed" and picks the next interview | Only for showing; "today" is known only on the device |

## Risks / Trade-offs

- [Touch on a large tablet: the board is shown, but dragging may not work] → The menu on
  each card works by touch.
- [Native dialogs are only imitated in the tests] → Check by hand in all four browsers in
  group 11.
- [Group 1 changes the width of all buttons] → It also checks every existing page, so
  nothing looks broken until its own group comes.
- [`getCalendarEvents()` loads all applications of the person] → Only a few columns. The
  limit of 2 seconds is tested with 500 applications in group 11.
- [Somebody saves a tracker with loaded applications] → The relation has no cascade, so
  applications are never changed by it.
- [Two members move the same card: the last one wins] → As today. Both changes are in the
  history.
- [The board does not show changes of other people until it is loaded again] → Accepted.

## Migration Plan

1. Merge the groups in the order of `tasks.md`. Run `npm ci` in `client/` after group 1.
2. There is no database migration and no new variable in `.env`.
3. The server groups only add fields and endpoints, so an older client still works.
4. Rollback: revert the pull request of the group. No data is affected.
