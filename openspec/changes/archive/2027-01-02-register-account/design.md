# Design

## Context

What the repository has today:

- `server/` is a bare NestJS 12 skeleton: a sample `AppController` and an
  e2e test for `GET /`. It has no configuration loading, no database access
  and no modules. It is CommonJS and loads Nest's ESM packages through
  `require(esm)`. Jest runs with `--experimental-vm-modules`.
- `client/` is the Vite + React 19 starter page. It has no router, no test
  runner and no API calls.
- `docker-compose.yml` runs `postgres:17-alpine` on `127.0.0.1:${DB_PORT}`
  (5433 in `.env.example`) with credentials from the root `.env`.
- CI (`.github/workflows/ci.yml`) has a `server` job (lint, unit, e2e, build)
  and a `client` job (lint, build). Neither has a database.

The requirements are in `specs/account-registration/spec.md` and
`specs/email-verification/spec.md`. The reasons for the change are in
`proposal.md`.

## Goals / Non-Goals

**Goals:**

- Give the server one way to reach PostgreSQL and run migrations, so that
  later changes (sessions, trackers) add tables the same way.
- Model the HLD account classes so that login and password reset can be added
  without changing the schema of `account` or `token`.
- Have one REST contract for registration and verification, fixed in this
  document, so that server and client work can go on in parallel.
- Make every test that needs PostgreSQL run in CI.

**Non-Goals:**

- No session or cookie handling, no auth guard, no `/me` endpoint.
- No shared validation package between client and server.
- No email templates beyond one plain-text verification email.
- No background job queue for email; sending happens during the request.

## Decisions

### D1 Configuration from the root `.env`

`@nestjs/config` loads `../.env` (the repository root, relative to `server/`)
and the process environment, which wins. The values are checked at startup
with a Zod schema, so a missing variable stops the app with a clear message.
New variables, added to `.env.example`:

| Variable | Example | Use |
|----------|---------|-----|
| `APP_URL` | `http://localhost:5173` | Base of the link in the email |
| `SMTP_HOST` | `localhost` | |
| `SMTP_PORT` | `1025` | |
| `SMTP_SECURE` | `false` | TLS on connect |
| `SMTP_USER`, `SMTP_PASSWORD` | empty | Empty for Mailpit |
| `MAIL_FROM` | `life tracker <no-reply@life-tracker.local>` | Sender |

Alternative considered: a `server/.env`. Rejected because compose already
reads the root `.env`, and one file is easier to keep right.

### D2 TypeORM with migrations only

`@nestjs/typeorm` with the `pg` driver, `synchronize: false` and
`migrationsRun: false`. A separate `server/src/database/data-source.ts`
exports the `DataSource` for the TypeORM CLI. npm scripts:
`migration:generate`, `migration:create`, `migration:run`,
`migration:revert`. Migrations live in `server/src/database/migrations/` and
are generated, then read and corrected by hand before they are committed.

The app does not run migrations on startup. Developers run
`npm run migration:run`; the e2e setup runs them on the test database.
Alternative considered: `migrationsRun: true`. Rejected because a schema
change should be a deliberate step, also in production later.

### D3 Account classes as single-table inheritance

One table `account` holds `User` and `Administrator`. TypeORM
`@TableInheritance` on the abstract `Account`, `@ChildEntity` on `User` and
`Administrator`, with a discriminator column `role` (`USER` | `ADMINISTRATOR`).

| Column | Type | Notes |
|--------|------|-------|
| `id` | integer, primary key | `GENERATED ALWAYS AS IDENTITY` |
| `role` | varchar | discriminator |
| `username` | varchar(30) | unique index on `lower(username)` |
| `email` | varchar(254) | stored lowercase, unique index |
| `password_hash` | varchar | |
| `banned` | boolean | default `false` |
| `email_verified` | boolean | `User`; default `false` |
| `dark_mode` | boolean | `User`; default `false` |
| `enabled_modules` | text[] | `User`; default `{}` |
| `pending_email` | varchar(254) null | `User` |
| `permissions` | text[] null | `Administrator` |
| `created_at` | timestamptz | default `now()` |

Why: FR 1.2 and FR 1.4 both say "this email is taken", and with one table
the unique index on `email` enforces both, also under concurrent requests.
Alternative considered: one table per class. Rejected because uniqueness
across two tables needs extra locking, and TypeORM's support for class-table
inheritance is weak.

The username keeps the case the Visitor typed, but uniqueness ignores case
through the index on `lower(username)`. The email is lowercased before it is
saved, so a plain unique index is enough.

The HLD columns that this change does not use yet (`dark_mode`,
`enabled_modules`, `pending_email`, `permissions`) are created now with
defaults, so the entity classes match the HLD from the start and later
changes do not need a migration for them.

### D4 Token table and storing only a hash of the token

Table `token`: `id` integer identity primary key, `account_id` integer (FK
to `account`, `ON DELETE CASCADE`, indexed), `value` varchar(64) unique, `type` (`VERIFICATION` |
`RESET`), `expires_at` timestamptz, `used` boolean default `false`.
`Token` has a `ManyToOne` to `Account`; `Account` has the inverse
`OneToMany` (the HLD's 0..* Tokens).

The raw token is 32 bytes from `crypto.randomBytes`, base64url-encoded, and
appears only in the email link. `value` stores its SHA-256 hex digest. A
database leak then does not hand out working links. Lookups hash the token
from the request and search by `value`.

`Token.isValid()` returns `!used && expiresAt > now`. Tests control "now"
with Jest fake timers or by writing `expires_at` directly, so the method
keeps the HLD signature.

When a new verification token is created for an account, the account's
earlier unused `VERIFICATION` tokens are set to `used = true` in the same
transaction (spec: "A new link replaces older links").

### D5 Password hashing with Node's scrypt

`node:crypto` `scrypt` with N = 2^17, r = 8, p = 1 (the OWASP minimum for
scrypt), a 16-byte random salt per password, a 32-byte key and
`maxmem` raised to fit. Stored as `scrypt$17$8$1$<salt b64>$<hash b64>`, so
the parameters can be raised later and old hashes still check. Comparison
uses `crypto.timingSafeEqual`.

The code lives in `server/src/account/password-hasher.ts`;
`Account.checkPassword` and `Account.changePassword` call it.
`changePassword` only hashes and stores; the FR 1.3 rule is checked by the
caller, so password reset can reuse the same check.

Alternatives considered: argon2id (the `argon2` package) is the stronger
choice but adds a native dependency that must build in CI; bcrypt limits
passwords to 72 bytes. scrypt is built in, salted and meets NFR-03.

### D6 Validation: one set of rules, on the server

A Zod schema in `server/src/account/registration.schema.ts` holds the
format rules (username, email, password, confirmation) with the exact
messages from the spec. `RegistrationValidator` (an injectable in the
account module) runs the schema, then for every field whose format is fine
checks uniqueness in `account`, and returns all field errors together.

The controller calls `RegistrationValidator`, answers 400 if there are
errors, and otherwise calls `AuthService.register`. `register` checks the
password rule again and relies on the unique indexes; a unique violation
(`23505`) is turned into the same field error. That covers two requests
racing each other.

Nest's `StandardSchemaValidationPipe` is not used for this body, because it
rejects before the uniqueness checks run, and the spec wants all errors at
once.

The client only checks that every field is filled in. Every other rule and
message comes from the server, so the rules exist once.

### D7 Email module

`server/src/email` exports:

- `EmailService`, a TypeScript interface, and an injection token
  `EMAIL_SERVICE` (interfaces do not exist at runtime).
- `SmtpEmailAdapter implements EmailService`, built on `nodemailer` with
  connection, greeting and socket timeouts of 10 seconds.

`sendEmail(to, subject, body)` never throws. It makes one attempt; if that
fails it waits 1 second and tries once more (NFR-13). It returns `true` if
either attempt was accepted by the SMTP server and `false` otherwise, and
logs the failure without the message body. With the retry inside the
adapter, every future caller (password reset, email change) gets the
NFR-13 behaviour.

`EmailModule` provides `{ provide: EMAIL_SERVICE, useClass: SmtpEmailAdapter }`.
Tests replace it with a `FakeEmailService` (in `server/test/support/`) that
records messages and can be told to fail.

Alternative considered: `@nestjs/mail`. Rejected for now because the HLD
already defines the abstraction (`EmailService` and its adapter), and a
second abstraction layer under it would add nothing. The adapter can switch
to it later without changes for callers.

Mailpit (`axllent/mailpit`) is added to `docker-compose.yml` with SMTP on
`127.0.0.1:1025` and the web UI on `127.0.0.1:8025`.

### D8 Registration and verification flow

- `register`: in one transaction, create the `User` and its `VERIFICATION`
  token (expires in 24 h). After the commit, send the email. The account
  stays if sending fails (spec, alternative flow 5b). The database
  transaction is not held open while SMTP runs.
- `verifyEmail(token)`: hash, look up a `VERIFICATION` token, and if
  `isValid()` set `used = true` and `emailVerified = true` in one
  transaction; return `true`. Return `false` for unknown, used or expired
  tokens. The update uses `WHERE used = false` so two clicks at once verify
  only once.
- `requestVerificationEmail(email)`: find a `User` with that email (lowercase)
  and `emailVerified = false`. If there is none, do nothing and report
  success. Otherwise replace the tokens (D4), send the email and return the
  result of `sendEmail`.

Email text (plain text, English):

```
Subject: Verify your email for life tracker

Hello <username>,

please confirm your email address by opening this link:
<APP_URL>/verify-email?token=<token>

The link is valid for 24 hours. If you did not sign up for life tracker,
you can ignore this email.
```

### D9 REST contract

The global prefix is `/api`. In development the Vite dev server proxies
`/api` to `http://localhost:3000`, so there is no CORS setup.

| Method and path | Body | Answers |
|-----------------|------|---------|
| `POST /api/auth/register` | `{ username, email, password, passwordConfirmation }` | `201 { username, email, emailSent: boolean }`; `400 { errors: { <field>: string[] } }` |
| `POST /api/auth/verify-email` | `{ token }` | `200 { verified: true }`; `400 { error: "invalid_token" }` |
| `POST /api/auth/verification-email` | `{ email }` | `202 {}`; `503 { error: "email_not_sent" }` |

Field keys in `errors` are `username`, `email`, `password` and
`passwordConfirmation`. Missing or non-string fields give `"This field is
required."` for that field.

The emailed link opens the client page `/verify-email?token=...`, and that
page sends the `POST`. The link does not call the API with `GET` directly,
because email security scanners open links in emails and would use up the
token before the Visitor clicks it.

### D10 Client

- `react-router` with these routes: `/` redirects to `/login`; `/login`
  (placeholder with "Sign up" and "Send a new verification link");
  `/register`; `/register/done` (check your email, or the 5b message);
  `/verify-email` (reads `token` from the query and posts it);
  `/verify-email/resend`.
- A small `api` helper (`fetch` + JSON) returns either data or the field
  errors.
- Forms use `<label for>`, `aria-invalid`, `aria-describedby` linking each
  field to its error, and an `aria-live` region for messages that concern the
  whole page. After a refused submit, focus moves to the first field with an
  error.
- Mobile-first CSS: one column, `max-width: 28rem`, inputs `width: 100%`,
  no fixed widths, checked at 360 px. The Vite starter content and assets are
  removed.
- Tests: Vitest with jsdom and Testing Library; `fetch` is stubbed per test.
  The client CI job adds `npm test`.

### D11 Tests and CI with a database

- Unit tests (`npm test`) need no database: password hasher, `Token.isValid`,
  the Zod schema, `SmtpEmailAdapter` with a stubbed nodemailer transport.
- Tests that need PostgreSQL are e2e tests in `server/test/`
  (`npm run test:e2e`). A Jest `globalSetup` connects to the server named by
  `DB_*`, creates `<DB_NAME>_test` if it does not exist (the compose user is
  a superuser) and runs the migrations on it. Each test file truncates
  `account` and `token` before each test. Local development data in
  `DB_NAME` is never touched. E2e tests run with `--runInBand`.
- E2e tests replace `EMAIL_SERVICE` with `FakeEmailService`; none need Mailpit.
  Mailpit is checked by hand in the last task group.
- CI: the `server` job gets a `postgres:17-alpine` service with a health
  check, and `DB_*`, `APP_URL`, `SMTP_*` and `MAIL_FROM` set as job
  environment variables (no `.env` in CI). Introduced in the first task group,
  so every later group can rely on it.

### Deviations from the SRS and HLD

| What | SRS/HLD | This design | Why |
|------|---------|-------------|-----|
| Async methods | `checkPassword(): boolean`, `changePassword(): void`, `register(): User`, `verifyEmail(): boolean`, `sendEmail(): boolean` | Same names and parameters; return `Promise<...>` | Hashing, database and SMTP are asynchronous in Node; a synchronous hash would block the server |
| Result of `register` | `register(): User` | `Promise<{ user: User, emailSent: boolean }>` | The answer of `POST /api/auth/register` needs `emailSent` (D9), and a `User` has no place for it; agreed |
| New method | no HLD method for FR 1.6 | `AuthService.requestVerificationEmail(email): Promise<boolean>` | FR 1.6 needs an entry point |
| New class | not in HLD | `RegistrationValidator` (account module) | Report every error at once (D6) |
| Discriminator | HLD has subclasses, no role attribute | column `role` | Needed for single-table inheritance (D3) |
| `Token.value` | the token value | SHA-256 of the token; the raw token is only in the email | A leaked database gives no working links (D4) |
| `createdAt` | not in HLD | `account.created_at` | Needed later for cleanup of unverified accounts |
| NFR-07 | store only username, email, password hash | Personal data is exactly that; the table also holds the HLD's non-personal fields and hashed tokens | Fields come from the HLD; tokens are needed for FR 1.5 |
| FR 1.1 | no username rule | 3–30 characters, `a-z A-Z 0-9 _ -`, unique regardless of case; email unique regardless of case | Agreed with the team for this change |
| FR 1.4 | refuse Administrator email | Same message as any used email | Does not reveal Administrator accounts; agreed |
| FR 1.6 | Visitor can request a new link | By entering the email; neutral answer for unknown, verified or Administrator emails | No sessions yet; agreed |
| 5b | send the link later | "Send a new link" form, the same as for 7a | One way to resend |
| Retry | NFR-13 says one retry | Retry inside `SmtpEmailAdapter` after 1 s | Every caller gets it |
| Password hashing | private `AuthService.hashPassword` | `server/src/account/password-hasher.ts`, called by `Account.checkPassword` and `Account.changePassword` (D5) | The `Account` methods need the hasher, and a private `AuthService` method is not reachable from them |
| Client tests | Jest (kick-off plan) | Vitest with jsdom and Testing Library (D10) | Fits Vite: it reuses the Vite config and transforms, so no separate Babel or ts-jest setup |

## Risks / Trade-offs

- [scrypt with N = 2^17 uses about 128 MiB per hash and takes around
  100 ms] → It runs on libuv's thread pool and does not block the event
  loop. Registrations are rare. If memory becomes a problem, lower N and
  record it, since the stored format includes the parameters.
- [Registration tells whether a username or email is used, as FR 1.2 asks]
  → That is accepted by the SRS. The neutral resend answer adds no further
  leak, but the 503 on resend does show that an unverified account exists.
  This is acceptable for the same reason.
- [SMTP during the request makes registration slow when the server hangs]
  → 10-second timeouts and one retry mean at most about 21 seconds; the
  client shows a busy state and blocks a second submit.
- [Unverified accounts reserve usernames and emails forever, so someone can
  block another person's email] → Agreed for now; `created_at` allows a later
  cleanup job.
- [No rate limiting on register and resend, so the resend form can be used to
  send many emails] → Out of scope; add `@nestjs/throttler` in the session
  change.
- [The test database is created by the e2e setup] → It needs the
  `CREATEDB` right, which the compose user and the CI service user have.

## Migration Plan

1. Run `docker compose up -d` (now with Mailpit) and copy the new variables
   from `.env.example` into `.env`.
2. Run `npm run migration:run` in `server/`; it creates `account` and `token`.
3. Rollback: `npm run migration:revert` drops both tables. There is no
   production data yet.
