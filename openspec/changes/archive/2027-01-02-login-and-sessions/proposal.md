# Proposal

## Why

A Visitor can create an account, but nobody can log in yet. This change
delivers the second part of UC1 "Register and log in": login, logout and
sessions. Every later part of life tracker needs to know who is logged in.

## Use case and requirements covered

UC1 "Register and log in", main flow from "the Visitor enters username or
email and password" to "the system opens the home page", with alternative
flows 9a, 9b, 9c, 9d and 9e.

| Id | Priority | Covered by |
|----|----------|------------|
| FR 1.7 | Must | `login` |
| FR 1.8 | Must | `login` |
| FR 1.9 | Must | `login` |
| FR 1.10 | Must | `login` |
| FR 1.11 | Must | `login` |
| FR 1.17 | Must | `sessions` |
| NFR-06 | Should | `sessions` |
| NFR-07 | Must | `sessions` |
| NFR-11 | Should | `login`, `sessions` |
| NFR-12 | Must | `login`, `sessions`, `request-limits` |

The SRS has no requirement for rate limits. The team decided to add them. They
protect FR 1.1, FR 1.6 and FR 1.8, and `register-account` left them for this
change.

## What Changes

- Server: sessions stored in PostgreSQL, with an HttpOnly cookie. No JWT.
- Server: `AuthService.login` and `AuthService.logout` from the HLD, and REST
  endpoints to log in, log out and ask who is logged in.
- Server: every endpoint needs a login unless it is marked as open.
- Server: limits per IP address for login, registration and new verification
  links.
- Client: a working login form on the first page, in place of the placeholder.
- Client: simple placeholder pages for the home page and the Administrator
  area, each with a "Log out" button. Only logged-in people can open them.
- Client: a message after a time-out and a message after too many attempts.

## Capabilities

### New Capabilities

- `login`: logging in with username or email and password, the refusals
  (wrong data, email not verified, banned account), and the page that opens
  after login.
- `sessions`: staying logged in, the end of a session after 30 minutes without
  activity, several devices, logging out, and who may open which page.
- `request-limits`: how many login, registration and new-link requests one IP
  address may send per minute.

### Modified Capabilities

None. `openspec/specs/` is still empty, because `register-account` is not
archived yet. This change does not edit `register-account`.

## Out of scope

- Password reset (FR 1.12 to 1.16), also the "Forgot password" link.
- Banning accounts and ending the sessions of a banned account (FR 9.8, 9.9).
  This change only refuses the login of an account that is already banned.
- Creating Administrators.
- Trackers, and the real content of the home page and the Administrator area.
- A list of the devices on which a person is logged in.
- TLS (NFR-04), which belongs to the deployment.

## Impact

- New server dependencies: `@nestjs/authentication` and `@nestjs/throttler`.
- New database table `session`, created by a second migration. Everyone runs
  `npm run migration:run` after pulling it.
- New REST endpoints under `/api/auth`: `login`, `logout` and `session`.
- The registration and new-link endpoints can now also answer 429.
- No new client dependencies and no new variables in `.env`.
- The server groups that change `AuthService` and `AuthController` wait for
  group 6 of `register-account`. See `tasks.md`.
