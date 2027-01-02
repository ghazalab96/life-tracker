# Proposal

## Why

Nothing in life tracker works without an account, and the server has no
accounts, no database access and no email yet. This change delivers the first
part of UC1 "Register and log in": a Visitor can create an account and verify
its email address. It also lays the persistence and email groundwork that
login, sessions and password reset will build on.

## Use case and requirements covered

UC1 "Register and log in", main flow up to "email verified -> login page",
with alternative flows 5a, 5b and 7a.

| Id | Priority | Covered by |
|----|----------|------------|
| FR 1.1 | Must | `account-registration` |
| FR 1.2 | Must | `account-registration` |
| FR 1.3 | Must | `account-registration` |
| FR 1.4 | Must | `account-registration` |
| FR 1.5 | Must | `email-verification` |
| FR 1.6 | Should | `email-verification` |
| NFR-03 | | `account-registration` |
| NFR-07 | | `account-registration` |
| NFR-11 | | `account-registration`, `email-verification` |
| NFR-12 | | `account-registration`, `email-verification` |
| NFR-13 | | `email-verification` |

## What Changes

- Server: TypeORM connected to the PostgreSQL from `docker-compose.yml`,
  configured from the root `.env`, with migrations (never `synchronize`).
- Server: `account` module (`server/src/account`) with the HLD classes
  `Account`, `User`, `Administrator`, `Token` and `AuthService`
  (`register`, `verifyEmail`), plus REST endpoints to register, verify an
  email and request a new verification link.
- Server: `email` module (`server/src/email`) with the `EmailService`
  interface and its `SmtpEmailAdapter` implementation.
- Development: Mailpit added to `docker-compose.yml` (SMTP 1025, web UI 8025);
  SMTP settings in `.env` and `.env.example`.
- Client: a login page as the first page (a placeholder with "Sign up"; the
  login itself is not built), a registration form, a verification page for
  the emailed link and a "Send a new link" form. Simple, accessible forms,
  English text, usable from 360 px width.
- CI: a PostgreSQL service so tests that need a database run on every pull
  request; client tests added to the client job.

## Capabilities

### New Capabilities

- `account-registration`: a Visitor creates a User account with username,
  email and password; input rules, uniqueness, refusal of Administrator
  emails, and how account data and passwords are stored.
- `email-verification`: the verification email and its link, verifying an
  email address, link expiry and single use, requesting a new link, and
  behaviour when the email cannot be sent.

### Modified Capabilities

None. There are no existing specs.

## Out of scope

- Login, logout and sessions (server-side sessions in PostgreSQL with an
  HttpOnly cookie come in a later change). The login page is only a
  placeholder with the "Sign up" link.
- Password reset (the `RESET` token type is defined but not used).
- Admin pages and any way to create Administrator accounts through the UI.
- Final visual design.
- Cleaning up accounts that are never verified.
- Rate limiting of registration and resend requests.

## Impact

- New server dependencies: `@nestjs/typeorm`, `typeorm`, `pg`,
  `@nestjs/config`, a password hashing library and an SMTP client.
- New client dependencies: a router and a test setup (Vitest and Testing
  Library).
- `docker-compose.yml`, `.env.example`, `.github/workflows/ci.yml` change.
- New database tables `account` and `token`, created by the first migration.
- New REST endpoints under `/api/auth`.
