# Tasks

Each numbered group is one small pull request with its tests. CI must be green
before it is merged. The REST contract (design D1) is fixed, so the client can be
built with stubbed answers before the server is ready.

"LS 6" means group 6 of the change `login-and-sessions`.

| Track | Groups | Order |
|-------|--------|-------|
| Server (Ghazal) | 1, 2 | 1 → 2 |
| Client (Ali) | 3, 4, 5 | (3 ∥ 4) → 5 |
| Both | 6 | after all others |

**Which groups must wait for `login-and-sessions`?**

| Group | Must wait for | Why |
|-------|---------------|-----|
| 1, 2 Server | Nothing | All server groups of `login-and-sessions` are in `main` |
| 3 Request form | Nothing | Only new files |
| 4 Page for the new password | Nothing | Only new files |
| 5 Routes and login page | **LS 6 and LS 7** | LS 6 edits `LoginPage.tsx`, LS 7 edits `App.tsx` |
| 6 Check by hand | **LS 6 and LS 7**, through group 5 | Needs the real login, the inner pages and "Log out" |

No group waits for LS 8: it edits only `RegisterPage.tsx`,
`ResendVerificationPage.tsx` and their tests, and this change does not touch them.

**Who touches which files?** The server track changes only `server/` and
`README.md`. The client track changes only `client/`. Each group ticks only its
own tasks in this file. Groups 3 and 4 add only new files and do not change
`App.tsx`, `App.test.tsx`, `LoginPage.tsx` or `index.css`.

## 1. Ask for a link on the server (server track) [parallel with 3 and 4]

- [x] 1.1 Make the helper that creates a verification token usable for both token types, with the type and the lifetime as parameters (D2). Let `test/support/token-in-email.ts` also find the token of a reset link. Verify that all existing e2e tests pass
- [x] 1.2 Implement `AuthService.requestPasswordReset(email)` with the email text of D2. Verify with e2e tests: a User, an Administrator and a User with an unverified email get one email with the right subject and link; case and spaces do not matter; unknown, banned and invalid emails get none; the database has only the hash and a time 60 minutes from now
- [x] 1.3 Verify with e2e tests: a new request makes older `RESET` tokens invalid and leaves `VERIFICATION` tokens alone; two requests at once leave one valid token; one failure then success sends one email; two failures mean two tries and no error
- [x] 1.4 Add `POST /api/auth/password-reset-email` (D1), which answers without waiting and logs errors (D2). Verify with e2e tests: the same `202 {}` for known, unknown, banned and invalid emails and when the email fails; the answer comes while the email service is still waiting; an error in the method does not stop the server, and the log has no email address and no link; 400 for a missing, empty and non-string field
- [x] 1.5 Set the limit of 5 per minute (D6) and add it to the table in `README.md`. Verify with e2e tests in `rate-limits.e2e-spec.ts`: the 6th request gives 429 with `Retry-After` and sends no email, also for an unknown email; a login still works

## 2. Check the link and set the password (server track, after 1) [parallel with 3 and 4]

- [x] 2.1 Implement `AuthService.checkResetToken(token)` and `POST /api/auth/check-reset-link` (D1, D3). Verify with e2e tests: 200 twice for the same link and at 59 minutes; `invalid_token` for a used, unknown, missing, non-string and `VERIFICATION` token and at 61 minutes; nothing changes in the database
- [x] 2.2 Add `resetPasswordSchema` with the shared password rule and comparison (D4). Verify with unit tests: every message of the contract, several errors together, the password is not changed; the existing registration tests pass without changes
- [x] 2.3 Implement `AuthService.endSessions(a)` (D5). Verify with e2e tests: all sessions of the account are gone, those of another account stay, and an old cookie gets `session_expired`
- [x] 2.4 Implement `AuthService.resetPassword(token, newPassword)` and `ResetRefusedError` (D4). Verify with e2e tests: the new password works and the old one does not; all sessions of the account end; an unverified email becomes verified; an Administrator can reset; the token works only once, also with two requests at once; a banned account stays banned; if ending the sessions fails, the old password and the link still work
- [x] 2.5 Add `POST /api/auth/reset-password` (D1). Verify with e2e tests: every status and body of the contract; a refused link is reported before a bad password; a refused password does not use up the link and ends no session; the answer has no password data and sets no login cookie; a verification token is refused, and a reset token is refused by `verify-email`

## 3. Request form (client track) [parallel with 1, 2 and 4]

- [x] 3.1 Build `ForgotPasswordPage` with the texts of D7, as a new file without a route. Verify with tests in a new `ForgotPasswordPage.test.tsx`: an empty field shows "This field is required." and nothing is sent; the email is sent to `/api/auth/password-reset-email`; the button is disabled while the request runs
- [x] 3.2 Handle the answers of D1. Verify with tests: the message after 202; "Too many attempts. Please try again in a minute." after 429, and the field keeps its text; a field error next to the field; the general message for a network error

## 4. Page for the new password (client track) [parallel with 1, 2 and 3]

- [x] 4.1 Build `ResetPasswordPage` with the check of the link (D7), as a new file without a route. Verify with tests in a new `ResetPasswordPage.test.tsx`: a valid link shows the form; `invalid_token` and a missing token show "This link has expired or was already used." with "Send a new link" to `/forgot-password` and no fields; a network error shows the general message and no form; only one check is sent under React Strict Mode
- [x] 4.2 Add the form for the new password. Verify with tests: empty fields show "This field is required." and nothing is sent; the passwords are sent exactly as typed; the button is disabled while the request runs; field errors appear next to their fields, both fields are empty and the first wrong one has the focus
- [x] 4.3 Handle the other answers. Verify with tests: 200 opens `/login` and the back button does not return to the link; `invalid_token` shows the page for a refused link; a network error keeps the form and shows the general message

## 5. Routes and "Forgot password" (client track, after 3 and 4, **and after LS 6 and LS 7**)

- [x] 5.1 Add the routes `/forgot-password` and `/reset-password` to `App.tsx`, open to everybody. Verify with route tests in `App.test.tsx`, also that a person who is not logged in sees both pages
- [x] 5.2 Add the link "Forgot password" to `LoginPage.tsx`. Verify with tests: the link opens the request form; the existing login tests still pass
- [x] 5.3 Check the login page and both new pages with every message at 360 px width. Verify that there is no horizontal scrolling and record the check in the pull request

## 6. Check server and client together (both, after 1 to 5)

- [ ] 6.1 With everything running, go through 8a by hand: "Forgot password" → email in Mailpit → open the link → new password → login page → log in. Verify that each step shows the text of the spec and that the old password is refused. Record the results in the pull request
- [ ] 6.2 Go through 8b: open a used link, an older link after a new request, a changed link, and a link whose `expires_at` was moved back in the database. Verify that each shows "This link has expired or was already used." and that "Send a new link" opens the form
- [ ] 6.3 Log in with two browsers, one of them Safari, and reset the password in a third one. Verify that both show "Time out. Please log in again." with the next action
- [ ] 6.4 Ask for a link for an unknown email, for a banned account (set `banned` in the database), and with Mailpit stopped. Verify that the page shows the same message equally fast each time, and that the login of the banned account shows the banned message
- [ ] 6.5 Reset the password of an account whose email is not verified. Verify that the login works after that
- [ ] 6.6 Ask 6 times in one minute. Verify that the page shows "Too many attempts. Please try again in a minute." and that it works again after the minute
- [ ] 6.7 Run `openspec validate password-reset --strict`. Verify that it reports the change as valid

## Workflow follow-up

- Archive `register-account` first, then `login-and-sessions`, then this change.
