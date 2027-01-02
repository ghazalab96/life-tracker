# Tasks

Each numbered group is one small pull request with its tests. CI must be green
before it is merged. The REST contract (design D6) is fixed, so the client can
be built with stubbed answers before the server is ready.

"RA 6" means group 6 of the change `register-account` (verification and new
link on the server).

| Track | Groups | Order |
|-------|--------|-------|
| Server (Ghazal) | 1, 2, 3, 4 | 1 → 2 → (3 ∥ 4) |
| Client (Ali) | 5, 6, 7, 8 | 5 → (6 ∥ 7 ∥ 8) |
| Both | 9 | after all others |

**Which groups must wait for RA 6?**

| Group | Waits for RA 6? | Why |
|-------|-----------------|-----|
| 1 Session base | No | Adds one line above the class in `auth.controller.ts`, nothing else that RA 6 touches |
| 2 Login | **Yes** | Edits `auth.service.ts` and `auth.controller.ts`, like RA 6 |
| 3 Logout | **Yes**, through group 2 | Edits `auth.service.ts` |
| 4 Rate limits | **Yes**, through group 2 | Needs the endpoint `verification-email` from RA 6 |
| 5, 6, 7, 8 Client | No | They use stubbed answers |
| 9 Check by hand | **Yes** | Needs a verified email |

**Who touches which files?** The server track changes only `server/` and
`README.md`. The client track changes only `client/`. Each group ticks only its
own tasks in this file. Groups 3 and 4 can be built at the same time, and so can
6, 7 and 8, because they edit different files.

## 1. Session base on the server (server track) [parallel with 5, 6, 7, 8]

- [x] 1.1 Add `@nestjs/authentication`; add the entity `Session` and generate the migration for the table `session` (D2). Check it by hand and delete the three `DROP NOT NULL` lines for `account`. Verify with `migration:run`, `migration:revert` and `migration:run`, and with an e2e test that deleting an account deletes its sessions
- [x] 1.2 Add `SessionStore` and register it with `AuthenticationStorage` (D2). Verify with e2e tests: save and read a session; activity only moves forward; activity does not bring a deleted session back; deleting twice gives `true`, then `false`; creating a session removes rows whose `expires_at` has passed
- [x] 1.3 Add `session.options.ts` with the settings of D1 and register `AuthenticationModule.forRootAsync`. Verify with unit tests: `secure` is on for an `https` address and off for `http`; `trustedOrigins` has the origin of `APP_URL`
- [x] 1.4 Add `SessionAuth`, and mark `AuthController` and `AppController` with `@Authenticate({ optional: true })` (D3). Verify with e2e tests that `GET /api` and all registration tests still pass without a cookie
- [x] 1.5 Add `SessionErrorFilter` (D4) and `SessionController` with `GET /api/auth/session` (D6). Verify with e2e tests, using sessions made with `SessionService`: a valid cookie gives `username` and `role` and no password hash; no cookie gives `not_logged_in`; an invented cookie gives `session_expired` and clears the cookie
- [x] 1.6 Verify the 30 minutes with e2e tests that move `last_active_at`: 29 minutes ago works and sets the time to now; 31 minutes ago gives `session_expired`; a request to an open endpoint with a cookie also restarts the time

## 2. Login on the server (server track, after 1 **and after RA 6**)

- [x] 2.1 Add the Zod schema for the login body with the keys and the message of D6. Verify with unit tests: missing, empty and non-string fields; spaces around `nameOrEmail` are removed; the password is not changed
- [x] 2.2 Implement `AuthService.login(nameOrEmail, password)` and `LoginRefusedError` (D5). Verify with e2e tests: login with username and with email, both in another case; wrong password and unknown name give the same code; an unknown name also runs one password check
- [x] 2.3 Verify the order of the refusals with e2e tests: banned, not verified, and both at once (banned wins), each with the right and with a wrong password; an Administrator can log in
- [x] 2.4 Add `POST /api/auth/login` to `AuthController` (D6). Verify with e2e tests: every status and body of the contract; the cookie is `HttpOnly` and `SameSite=Lax`; its value is not in the database; no refused login creates a session; a second login in the same browser deletes the first session; a login sent from another website is refused

## 3. Logout on the server (server track, after 2, so **after RA 6**) [parallel with 4]

- [x] 3.1 Implement `AuthService.logout()` and `POST /api/auth/logout` in `SessionController` (D5, D6). Verify with e2e tests for a User and an Administrator: 200, the row is gone, the cookie is cleared and the old cookie no longer works
- [x] 3.2 Verify with e2e tests: with two logins of one account, logging out ends only one; without a cookie the answer is `not_logged_in`; after 31 minutes it is `session_expired`

## 4. Rate limits on the server (server track, after 2, so **after RA 6**) [parallel with 3]

- [x] 4.1 Add `@nestjs/throttler`, `ThrottlerModule` and `RateLimitGuard` with the 429 body of D6. Let `createTestApp()` replace the counters, with the option `rateLimits: true` to keep them (D7). Verify that all existing e2e tests still pass
- [x] 4.2 Set 10 per minute on login, and 5 per minute each on registration and new verification link. Verify with e2e tests in a new file: the 11th login with the right password and the 6th registration and new link give 429 with `Retry-After`; no account is created and no email is sent
- [x] 4.3 Verify with e2e tests that the limits are separate for each endpoint and each IP address, and that a request works again after the minute
- [x] 4.4 Add a short part "Login and limits" to `README.md`: a login ends after 30 minutes without activity, the three limits, and the note about `trust proxy` for the deployment. Verify by reading it on the pull request

## 5. Client base (client track) [parallel with 1, 2, 3 and 4]

- [ ] 5.1 Move the shared code of `postJson` to `api/request.ts`, add `getJson`, and add the codes of D6. Verify with unit tests for 200, 400, 401, 403, 429 and a network error; the existing `postJson` tests pass without changes
- [ ] 5.2 Add `session/session.ts` with `SessionInfo`, `homePath(role)` and `toLogin(error)` (D8). Verify with unit tests for both roles and for `not_logged_in`, `session_expired` and another code
- [ ] 5.3 Add the routes `/home` and `/admin` with `HomePage` ("Home") and `AdminPage` ("Administrator area"), for now only with a heading. Verify with route tests in `App.test.tsx`

## 6. Login page (client track, after 5) [parallel with 7 and 8]

- [ ] 6.1 Replace the placeholder with the form of the `login` spec; keep both links. Verify with tests in a new `LoginPage.test.tsx`: empty fields show "This field is required." and nothing is sent; the button is disabled while the request runs
- [ ] 6.2 Handle the answers of `POST /api/auth/login` with the texts of D8. Verify with one test per code: the right text; the link "Send a new link" only for `email_not_verified`; the name stays, the password is empty and has the focus; a User goes to `/home` and an Administrator to `/admin`
- [ ] 6.3 Ask `GET /api/auth/session` when the page opens, and show the time-out message (D8). Verify with tests: a logged-in User and Administrator are led to their page; `session_expired` and the state `timedOut` show "Time out. Please log in again."; `not_logged_in` shows no message
- [ ] 6.4 Check the page with each message at 360 px width. Verify that there is no horizontal scrolling and record the check in the pull request

## 7. Inner pages and "Log out" (client track, after 5) [parallel with 6 and 8]

- [ ] 7.1 Add `RequireSession` and use it for `/home` and `/admin` in `App.tsx` (D8). Verify with tests: a Visitor sees the login page and never the inner page; `session_expired` leads to the login page with `timedOut`; the wrong role leads to the other page; a network error shows the general message
- [ ] 7.2 Show the username and a short text on both placeholder pages. Verify with tests for both pages
- [ ] 7.3 Add `LogoutButton` to both pages. Verify with tests: 200 and `not_logged_in` open the login page without `timedOut`; `session_expired` opens it with `timedOut`; a network error keeps the page and shows the general message
- [ ] 7.4 Check both pages at 360 px width. Verify that there is no horizontal scrolling and record the check in the pull request

## 8. "Too many attempts" on the finished pages (client track, after 5) [parallel with 6 and 7]

- [ ] 8.1 Show "Too many attempts. Please try again in a minute." on `/register` for `too_many_attempts` and keep the form. Verify with a test
- [ ] 8.2 Do the same on `/verify-email/resend`. Verify with a test

## 9. Check server and client together (both, after 1 to 8 and **after RA 6**)

- [ ] 9.1 With everything running, go through the main flow and 9a, 9b, 9c and 9e by hand. For 9c set `banned` in the database. Verify that each step shows the text of the spec, and record the results in the pull request
- [ ] 9.2 Go through 9d with an Administrator: register a normal account and change its `role` to `ADMINISTRATOR` in the database. Verify that the Administrator area opens and that `/home` leads back to it
- [ ] 9.3 Log in with two browsers, one of them Safari. Verify that logging out in one does not change the other, and that the time-out message appears after `last_active_at` was moved back in the database
- [ ] 9.4 Send 11 logins in one minute. Verify that the page shows "Too many attempts. Please try again in a minute." and that the login works again after the minute
- [ ] 9.5 Run `openspec validate login-and-sessions --strict`. Verify that it reports the change as valid

## Workflow follow-up

- Archive `register-account` before this change.
- After that, the spec `account-registration` still says "Logging in is not part
  of this change". Before this change is archived, add a small delta that
  removes this sentence.
