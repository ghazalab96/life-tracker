# Proposal

## Why

A person who forgot the password cannot get back into the account today. This
change delivers the last part of UC1 "Register and log in": a Visitor asks for a
link by email and sets a new password with it.

## Use case and requirements covered

UC1 "Register and log in", alternative flows 8a and 8b.

| Id | Priority | Covered by |
|----|----------|------------|
| FR 1.12 | Must | `password-reset` |
| FR 1.13 | Must | `password-reset` |
| FR 1.14 | Must | `password-reset` |
| FR 1.15 | Must | `password-reset` |
| FR 1.16 | Must | `password-reset` |
| NFR-03 | Must | `password-reset` |
| NFR-11 | Should | `password-reset` |
| NFR-12 | Must | `password-reset` |
| NFR-13 | Must | `password-reset`, with one difference (see `design.md`) |

The SRS has no requirement for three rules that the team decided to add: the
limit per IP address, the end of all logins after a reset, and that a reset also
verifies the email.

## What Changes

- Server: `AuthService.requestPasswordReset` and `AuthService.resetPassword`
  from the HLD, and REST endpoints to ask for a link, check a link and set a new
  password.
- Server: `AuthService.endSessions` from the HLD. A reset ends all logins of the
  account on all devices.
- Server: a limit of 5 requests for a link per minute and IP address.
- Client: a "Forgot password" link on the login page, a page to ask for the link
  and a page to set the new password.

## Capabilities

### New Capabilities

- `password-reset`: asking for a link by email, what the page shows, how long
  and how often a link works, setting the new password, and what changes for the
  account after that.

### Modified Capabilities

None. `openspec/specs/` is still empty, because `register-account` and
`login-and-sessions` are not archived yet. This change does not edit them. The
"Forgot password" link and the new limit are therefore in the `password-reset`
spec, and not in `login` or `request-limits`.

## Out of scope

- Changing the password in the profile (UC8).
- A reset started by an Administrator (FR 9.13, 9.14).
- Banning accounts (FR 9.8, 9.9). This change only sends no email to an account
  that is already banned.
- Trackers.

## Impact

- Three new REST endpoints under `/api/auth`. The existing ones do not change.
- No new table and no migration: the table `token` already has the type `RESET`.
- No new dependencies and no new variables in `.env`.
- The server track can start at once. One client group waits for groups 6 and 7
  of `login-and-sessions`. See `tasks.md`.
