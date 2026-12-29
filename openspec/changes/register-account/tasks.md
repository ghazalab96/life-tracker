# Tasks

Each numbered group is one small pull request. Its tests are part of it, and
CI must be green before it is merged. The design's REST contract (D9) is
fixed, so client groups can be built against it before the server side
exists.

**Parallel work for two people:**

| Track | Groups | Order |
|-------|--------|-------|
| A, server | 1 → (2 ∥ 3) → 5 → 6 | 2 and 3 can be done at the same time once 1 is merged |
| B, client | 4 → (7 ∥ 8) | 4 can start right away, alongside 1; 7 and 8 can be done at the same time once 4 is merged |
| Both | 9 | after 6, 7 and 8 |

Track A and track B never touch the same files, so one person can take each
track. Groups marked **[parallel]** below can be done at the same time as the
group or groups named.

## 1. Server configuration, database connection and CI database (track A)

- [ ] 1.1 Add `@nestjs/config` and a Zod schema for `DB_*`, `APP_URL`, `SMTP_*` and `MAIL_FROM`; load the root `.env` (D1). Verify with a unit test that a missing variable fails validation with its name in the message
- [ ] 1.2 Add `APP_URL`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` and `MAIL_FROM` to `.env.example` with Mailpit values, and add a Mailpit service (`axllent/mailpit`, `127.0.0.1:1025` and `127.0.0.1:8025`) to `docker-compose.yml`. Verify that `docker compose up -d` starts it and `http://localhost:8025` opens
- [ ] 1.3 Add `@nestjs/typeorm`, `typeorm` and `pg`; register `TypeOrmModule.forRootAsync` from the config with `synchronize: false` and `migrationsRun: false`; add `src/database/data-source.ts` and the `migration:generate`, `migration:create`, `migration:run` and `migration:revert` scripts (D2). Verify that `npm run migration:run` runs against the compose database and reports no pending migrations
- [ ] 1.4 Set the global prefix `/api` in `main.ts` and in the e2e app setup, and update the existing e2e test for `GET /api`. Verify with `npm run test:e2e`
- [ ] 1.5 Add a Jest e2e `globalSetup` that creates `<DB_NAME>_test` if missing and runs the migrations, a `test/support` helper that builds the app against the test database and truncates tables, and `--runInBand` for e2e (D11). Verify with an e2e test that runs `SELECT 1` through the app's `DataSource`
- [ ] 1.6 Add a `postgres:17-alpine` service with a health check to the CI `server` job and set `DB_*`, `APP_URL`, `SMTP_*` and `MAIL_FROM` as job variables. Verify that CI is green on the pull request with the database e2e test from 1.5
- [ ] 1.7 Document local setup in `README.md`: copying `.env`, `docker compose up -d`, `npm run migration:run`, Mailpit at `http://localhost:8025`, and that e2e tests use the `_test` database. Verify by following the steps from a fresh clone

## 2. Account entities, password hashing and first migration (track A) [parallel with 3]

- [ ] 2.1 Add `server/src/account/password-hasher.ts` with scrypt N = 2^17, r = 8, p = 1, a 16-byte salt, the `scrypt$...` format and `timingSafeEqual` (D5). Verify with unit tests: the right password checks, a wrong one fails, two hashes of the same password differ, and the stored string does not contain the password
- [ ] 2.2 Add the entities `Account` (abstract, `@TableInheritance` with `role`), `User`, `Administrator` and `Token` with the HLD fields and the columns of D3 and D4; implement `checkPassword` and `changePassword` with the hasher, and `Token.isValid()`. Verify with unit tests for `checkPassword`, `changePassword` and `isValid` (unused and in the future; used; expired, using Jest fake timers)
- [ ] 2.3 Generate the first migration for `account` and `token`; check by hand the unique index on `lower(username)`, the unique index on `email` and on `token.value`, the foreign key with `ON DELETE CASCADE` and the defaults; add `AccountModule` with `TypeOrmModule.forFeature`. Verify with `migration:run` followed by `migration:revert`, and with an e2e test that saving two users whose usernames differ only in case fails with a unique violation

## 3. Email module (track A) [parallel with 2]

- [ ] 3.1 Add `server/src/email` with the `EmailService` interface, the `EMAIL_SERVICE` token and `EmailModule` (D7). Verify that the module compiles and is imported in `AppModule` with `npm run build`
- [ ] 3.2 Implement `SmtpEmailAdapter` with `nodemailer`, 10-second timeouts and one retry after 1 second; it never throws and logs failures without the body. Verify with unit tests on a stubbed transport: success on the first try (one call, `true`); failure then success (two calls, `true`); two failures (two calls, `false`); a thrown error is turned into `false`
- [ ] 3.3 Add `server/test/support/fake-email.service.ts` that records sent messages and can be set to fail N times. Verify with a unit test of the fake itself

## 4. Client foundation (track B) [parallel with 1, 2 and 3]

- [x] 4.1 Remove the Vite starter content and assets, add mobile-first base CSS (one column, `max-width: 28rem`, inputs `width: 100%`) and set `<html lang="en">` and the page title. Verify that `npm run build` and `npm run lint` pass
- [x] 4.2 Add Vitest, jsdom and Testing Library with an `npm test` script, and add `npm test` to the CI `client` job. Verify with a first test and a green CI run
- [x] 4.3 Add `react-router` with the routes from D10 (`/` redirects to `/login`; the other pages are placeholders) and the Vite proxy from `/api` to `http://localhost:3000`. Verify with tests that `/` shows the login page and that unknown paths show a "Page not found" message
- [x] 4.4 Build the login placeholder page with a "Sign up" link to `/register` and a "Send a new verification link" link to `/verify-email/resend`. Verify with a test that "Sign up" leads to the registration route
- [x] 4.5 Add the `api` helper (`postJson`) that returns either the data or `{ errors }` from a 400 answer, and a general error for network failure and 5xx. Verify with unit tests using a stubbed `fetch`
- [x] 4.6 Add accessible form building blocks: a text field with label, `aria-invalid` and `aria-describedby` error text, and a page message in an `aria-live` region. Verify with tests that the error text is linked to its input

## 5. Registration on the server (track A, after 2 and 3)

- [ ] 5.1 Add the Zod schema with the username, email, password and confirmation rules and the exact messages of the `account-registration` spec (D6). Verify with unit tests for every rule, including trimming, lowercasing the email and the password with special characters
- [ ] 5.2 Add `RegistrationValidator`, which runs the schema and checks uniqueness of username and email (any role) for fields whose format is fine. Verify with e2e tests: username taken regardless of case, email taken, email of an unverified account, email of an Administrator (inserted directly), and several errors returned together
- [ ] 5.3 Implement `AuthService.register(username, email, password)`: check the password rule again, create the `User` and its 24-hour `VERIFICATION` token in one transaction, map a unique violation to the field error, then send the email of D8 through `EMAIL_SERVICE`. Verify with e2e tests that the account and token exist, that the stored token value is the SHA-256 of the token in the link, and that a forced unique violation gives the field error
- [ ] 5.4 Add `POST /api/auth/register` as in D9. Verify with e2e tests: a valid request gives 201 with `emailSent: true` and one email to the right address with the right subject and link; a password of "abc" gives 400 with the password error; the response contains no password or hash
- [ ] 5.5 Verify alternative flow 5b with e2e tests using `FakeEmailService`: one failure then success gives `emailSent: true` and one email; two failures give 201 with `emailSent: false` and the account kept

## 6. Verification and new link on the server (track A, after 5)

- [ ] 6.1 Implement `AuthService.verifyEmail(token)` as in D8 with the `WHERE used = false` update. Verify with e2e tests: a valid token verifies and is marked used; a used, expired (`expires_at` set in the past), unknown or `RESET` token returns `false` and changes nothing; a token 23 h 59 min old still works
- [ ] 6.2 Add `POST /api/auth/verify-email` as in D9. Verify with e2e tests for 200 and for 400 `invalid_token`
- [ ] 6.3 Implement `AuthService.requestVerificationEmail(email)`, which replaces older unused verification tokens and sends a new email. Verify with e2e tests: the email is matched regardless of case; after a new link the old token is refused and the new one works; unknown, verified and Administrator emails send nothing
- [ ] 6.4 Add `POST /api/auth/verification-email` as in D9. Verify with e2e tests: 202 for unverified, unknown and verified emails; 503 `email_not_sent` after two send failures for an unverified account

## 7. Registration pages in the client (track B, after 4) [parallel with 8]

- [ ] 7.1 Build the registration form on `/register` with the four labelled fields, a "Sign up" button and a required-field check. Verify with tests that empty fields show "This field is required." and no request is sent
- [ ] 7.2 Send the form with `postJson` to `/api/auth/register`; show the server's field errors next to their fields, keep username and email, empty both password fields, move focus to the first field with an error, and disable the button while the request runs. Verify with tests against a stubbed 400 with several errors
- [ ] 7.3 Show `/register/done`: "check your email" with the address when `emailSent` is true; otherwise "We could not send the verification email. Please try again later." with a "Send a new link" link. Verify with tests for both answers
- [ ] 7.4 Check the login page, the form and the done page at 360 px width in the browser's device mode. Verify that there is no horizontal scrolling and record the check in the pull request

## 8. Verification pages in the client (track B, after 4) [parallel with 7]

- [ ] 8.1 Build `/verify-email`: read `token`, post it once (also under React Strict Mode), show a busy state, then either "Your email is verified. You can now log in." with a link to the login page, or "This link has expired or was already used." with "Send a new link". A missing token shows the error. Verify with tests for 200, 400 and a missing token, and that only one request is sent
- [ ] 8.2 Build `/verify-email/resend` with an email field: on 202 show "If an unverified account uses this email, we sent a new link to it."; on 503 show "We could not send the verification email. Please try again later." Verify with tests for both answers and the required-field check
- [ ] 8.3 Check both pages at 360 px width in the browser's device mode. Verify that there is no horizontal scrolling and record the check in the pull request

## 9. End-to-end check with Mailpit (both, after 6, 7 and 8)

- [ ] 9.1 With compose, server and client running, go through the main flow by hand: login page → "Sign up" → register → email in Mailpit → open the link → email verified → login page. Verify that `email_verified` is `true` in the database, and record the steps in the pull request
- [ ] 9.2 Go through alternative flows 5a, 5b (stop Mailpit) and 7a (open the same link twice, then "Send a new link"). Verify that each shows the spec's message, and record the results in the pull request
- [ ] 9.3 Run `openspec validate register-account --strict`. Verify that it reports the change as valid

## Workflow follow-up

- Archive the change with `/openspec-archive-change register-account` after all groups are merged.
