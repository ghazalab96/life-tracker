# Proposal

## Why

A User can log in, but the home page is empty. This change delivers the first
useful part of life tracker: a User creates an application tracker and follows
job applications in it. It also lays the base that every later tracker shares:
trackers, members and roles.

## Use case and requirements covered

UC2 "Manage job applications": the main flow without the calendar and without
notes, and alternative flows 4a, 4b, 7a and 7c. From UC3 only the part that UC2
needs: see the own trackers, open one, and flow 3b "New tracker".

| Id | Priority | Covered by |
|----|----------|------------|
| FR 2.1 to 2.5 | Must (2.5: Should) | `job-applications` |
| FR 2.6 | Must | `job-applications`, without notes |
| FR 2.7, 2.9 to 2.13 | Must | `job-applications` |
| FR 2.16 | Must | `job-applications` |
| FR 2.17 | Must | `job-applications`, without the calendar |
| FR 2.18 | Must | `trackers`, `job-applications` |
| FR 3.5 to 3.7 | Must | `trackers`, only for application trackers |
| FR 3.8 | Must | `trackers`, as one simple list without modules |
| NFR-01, NFR-02 | Should | `job-applications` |
| NFR-05 | Must | `trackers` |
| NFR-08, NFR-09 | Must | `design.md` (structure, not visible to a User) |
| NFR-10 | Should | `job-applications` |
| NFR-11 | Should | `trackers`, `job-applications` |
| NFR-12 | Must | `trackers`, `job-applications` |

## What Changes

- Server: a new module `tracker-core` with the HLD classes `Tracker` (abstract)
  and `Membership`, the roles Owner, Editor and Viewer, and one shared check of
  membership and role for every tracker request.
- Server: a new module `application-tracker` with the HLD classes
  `ApplicationTracker`, `JobApplication` and `StatusChange`.
- Server: REST endpoints to list and create trackers, and to list, add, read,
  edit and delete applications and change their status.
- Client: the home page lists the trackers of the User and has "New tracker".
- Client: pages for the list of applications, a new application, its details and
  editing it.

## Capabilities

### New Capabilities

- `trackers`: creating a tracker, the list of trackers on the home page, and who
  may see and change a tracker.
- `job-applications`: the applications of an application tracker, with their
  data, status, progress and status history.

### Modified Capabilities

None. `openspec/specs/` is still empty, because the earlier changes are not
archived yet. This change does not edit them.

## Out of scope

- Notes, search, filter and sort (FR 2.8, 2.14, 2.15). They are the next change.
- Sharing and invitations (UC5, UC6). The roles already work on the server, but
  there is no page to add a member.
- Calendar and notifications (FR 3.13 to 3.18).
- Renaming and deleting a tracker (FR 3.9, 3.10).
- Turning modules on and off, and the summary on the home page (FR 3.1 to 3.4,
  3.12).
- Export and import (UC7) and the chores tracker (UC4).
- A board with columns, as in the UI mockup.

## Impact

- New tables `tracker`, `membership`, `job_application` and `status_change`, in
  two migrations. Everyone runs `npm run migration:run` after pulling them.
- New REST endpoints under `/api/trackers`. The existing ones do not change.
- No new dependencies and no new variables in `.env`.
- Two client groups wait for group 7 of `login-and-sessions` (pull request #21).
  See `tasks.md`.
