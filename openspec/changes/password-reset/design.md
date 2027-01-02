# Design

## Context

This change builds on `register-account` and `login-and-sessions`. Their
decisions stay valid and are quoted as "RA D9" and "LS D6". What `main` has
today:

- The table `token` with the type `RESET` (not used yet), `Token.isValid()`, and
  in `AuthService` the helpers that create a secret and store only its hash
  (RA D4). They are written for verification links only.
- `Account.changePassword`, which hashes but does not save and does not check
  the password rule (RA D5). The rule is `passwordSchema` in
  `registration.schema.ts`.
- Sessions in the table `session`, found by `account_id`. A cookie whose session
  is gone gets `session_expired` (LS D4).
- `RateLimitGuard` and `@Throttle` per endpoint (LS D7).
- In the client, `postJson`, `TextField` and `PageMessage`. `request.ts` already
  knows the codes `invalid_token` and `too_many_attempts`.

Ali still works on groups 6, 7 and 8 of `login-and-sessions`. They edit
`LoginPage.tsx`, `App.tsx`, `RegisterPage.tsx` and `ResendVerificationPage.tsx`.

The requirements are in `specs/password-reset/spec.md`.

## Goals / Non-Goals

**Goals:**

- One fixed REST contract (D1), so both tracks can work at the same time.
- Neither the answer nor its time shows whether an email has an account.
- `endSessions` is ready to be used again when banning is built (FR 9.9).

**Non-Goals:**

- No job queue for emails.
- No change to the existing endpoints, codes and texts.

## Decisions

### D1 REST contract

This contract is fixed. To change it, both tracks must agree first.

| Method and path | Login needed | Body | Answers |
|-----------------|--------------|------|---------|
| `POST /api/auth/password-reset-email` | no | `{ email }` | `202 {}`; `400 { errors }`; `429 { error: "too_many_attempts" }` |
| `POST /api/auth/check-reset-link` | no | `{ token }` | `200 { valid: true }`; `400 { error: "invalid_token" }` |
| `POST /api/auth/reset-password` | no | `{ token, password, passwordConfirmation }` | `200 {}`; `400 { error: "invalid_token" }`; `400 { errors }` |

- `password-reset-email`: `errors` has only the key `email`, with
  `["This field is required."]` for a missing, empty or non-string field. Every
  other text gives `202`, also one that is not an email address.
- `check-reset-link` and `reset-password`: a missing, non-string, unknown, used
  or expired `token` gives `invalid_token`. The server does not say which.
- `reset-password`: `errors` has the keys `password` and `passwordConfirmation`
  with the texts of the registration. The link is checked first, so a request
  with a refused link and a bad password gets only `invalid_token`.
- A 429 also has the header `Retry-After` (LS D6).
- No answer sets a login cookie.
- The link in the email is `<APP_URL>/reset-password?token=<token>`.

`check-reset-link` only reads, but it is a `POST`, so that the secret is not part
of an API address, which servers and proxies write into their logs. The two
endpoints with a token have no limit: the secret has 256 bits and cannot be
guessed (as `verify-email`, LS D6).

All three endpoints go into `AuthController`, which is open to everybody.

### D2 Asking for a link

`AuthService.requestPasswordReset(email): Promise<void>`:

1. Clean and check the email with `emailSchema`. Not valid: stop.
2. In one transaction: find the `Account` with this email and `banned = false`
   and lock its row; set its unused `RESET` tokens to `used = true`; create a new
   `RESET` token that expires in 60 minutes. No account: stop.
3. After the commit, send the email with `EMAIL_SERVICE`. The adapter tries twice
   and logs a failure without the link (RA D7).

The lock makes sure that two requests at once leave only one valid link. The
search uses `Account`, so it finds Users and Administrators.

**The controller does not wait for this method.** It checks the field, starts the
method, and answers `202` at once. So the time is the same for every email: the
search in the database, the new token and the email (up to about 21 seconds when
the mail server hangs) all happen after that. The controller must catch and log
errors of the method, because an unhandled rejection stops the Node process. The
log entry must not contain the email or the link.

Alternatives considered: waiting only for the database part still shows a small
difference between a known and an unknown email. A fixed waiting time is hard to
choose and slows everybody down. The package `@nestjs/authentication` has its
own `PasswordResetService`, but it needs its own store and password hasher and
would bypass `Token` and the method names of the HLD.

`createVerificationToken` becomes a helper for both types, with the type and the
lifetime as parameters. The verification links do not change.

Email (plain text):

```
Subject: Set a new password for life tracker

Hello <username>,

someone asked for a new password for your account. To set one, open this link:
<APP_URL>/reset-password?token=<token>

The link works once and for 60 minutes. If you did not ask for it, you can
ignore this email. Your password stays the same.
```

### D3 Checking the link

`AuthService.checkResetToken(token): Promise<boolean>` hashes the token, looks
for a `RESET` token with this value and returns `isValid()`. It changes nothing,
so mail scanners and a second click do no harm.

### D4 Setting the new password

The controller calls `checkResetToken` first, then checks both passwords with a
new `resetPasswordSchema`, then calls `resetPassword`. The schema uses
`passwordSchema` and the same comparison as the registration, which is moved
into a shared helper, so the rule and the texts exist once.

`AuthService.resetPassword(token, newPassword): Promise<void>` runs in one
transaction:

1. Find the `RESET` token and check `isValid()`.
2. Lock the row of its account, and only then set the token to `used = true`
   with `WHERE used = false`. This is the same order as in D2 and `verifyEmail`,
   so the methods cannot block each other. If no row was changed, somebody else
   was faster.
3. `account.changePassword(newPassword)` and save. For a `User`, also set
   `emailVerified = true`.
4. `endSessions(account)` with the same transaction (D5).

If the link is refused, the method throws `ResetRefusedError`, and the controller
answers `invalid_token`. If any step fails, everything is rolled back: the old
password stays and the link still works.

The method does not look at `banned`. A person who was banned after the link was
sent can set a password, and the login still says that the account is banned.
This is clearer than "This link has expired", which would not be true.

### D5 Ending all logins

`AuthService.endSessions(a)` from the HLD deletes all rows of the account in
`session`. It gets an optional second parameter, the `EntityManager` of the
transaction, so the new password and the end of the logins happen together or
not at all.

Alternative considered: `SessionService.revokeAll` of the package. It uses its
own database connection, so it cannot be part of the transaction.

The next request of each device has a cookie without a session, so it gets
`session_expired` (LS D4) and the client shows "Time out. Please log in again."
LS D4 left open whether this text fits after a password reset. The team decided
that it does. So there is no new code and no new text in the client.

This is also true for the browser in which the password was set. If it was still
logged in to this account, the login page shows this message after the reset. In
the normal case, the person was not logged in and the login page shows no message.

### D6 Limit

`RateLimitGuard` with `@Throttle` (5 per 60 seconds) on `password-reset-email`.
It counts separately from the other limits. The guard runs before the search for
the account, so a 429 reveals nothing.

### D7 Client

| File in `client/src` | Use |
|----------------------|-----|
| `pages/ForgotPasswordPage.tsx` | Request form at `/forgot-password` |
| `pages/ResetPasswordPage.tsx` | Page of the link at `/reset-password` |
| `App.tsx` | The two new routes |
| `pages/LoginPage.tsx` | The link "Forgot password" |

Both pages are open routes, without `RequireSession`.

`ForgotPasswordPage` works like `ResendVerificationPage`: only the empty field is
checked in the browser, the button is disabled while the request runs, and the
form stays visible with its text after the answer.

`ResetPasswordPage` has these states:

| State | When | Shows |
|-------|------|-------|
| checking | the page opens with a token | "Checking your link…" |
| form | `valid: true` | both password fields and "Save password" |
| refused | no token, or `invalid_token` from either endpoint | the message and "Send a new link" to `/forgot-password` |
| failed | any other answer to the check | the general error message, no form |

- After `200` the page opens `/login` and replaces the history entry, so the back
  button does not lead to the used link.
- After `errors`, both fields are empty and the first field with an error gets
  the focus, as in `RegisterPage`.
- After any other error, the form stays and shows the general error message.

Texts:

| Place | Text |
|-------|------|
| Link on the login page | Forgot password |
| Heading and help text of the form | Forgot password / Enter the email address of your account. We will send you a link to set a new password. |
| Button of the form | Send link |
| After `202` | If an account uses this email, we sent a link to it. No email? Please try again later. |
| `too_many_attempts` | Too many attempts. Please try again in a minute. |
| Heading of the link page | Set a new password |
| While checking | Checking your link… |
| Fields and button | New password / Confirm new password / Save password |
| `invalid_token` | This link has expired or was already used. (with "Send a new link") |
| anything else | Something went wrong. Please try again later. |

To work next to groups 6 and 7 of `login-and-sessions`, the two pages are built
first as new files only. Their tests render the page with its own small
`<Routes>`. One later group adds the routes and the link on the login page.

### D8 Tests

- Server e2e tests run on the real test database. They set `expires_at` in the
  past with SQL, so no test waits.
- Tests of the account rules call `requestPasswordReset` directly and wait for
  it. Tests of the endpoint spy on this method and wait for the promise it
  returned, before they check that an email was sent or not sent.
- To test that the answer does not wait, the email service of the test returns a
  promise that the test resolves only after it has the answer.
- Client tests stub `fetch` with the answers of D1.

### Deviations from the SRS and HLD

| What | SRS/HLD | This design | Why |
|------|---------|-------------|-----|
| Email could not be sent | NFR-13: then show a clear message | The usual message, with "No email? Please try again later." | An error would show that the account exists (FR 1.13); decided |
| Banned account | FR 1.14: send the link for an existing account | No email | Decided. The person cannot log in anyway |
| Verified email | Only the verification link verifies (FR 1.5) | A reset verifies too | Decided. The link came from this email |
| End of all logins | Not in the SRS for a reset | All logins of the account end | Decided. Whoever knew the old password is logged out |
| Limit | No requirement | 5 requests per minute and IP address | Decided, as in `login-and-sessions` |
| Async methods | `requestPasswordReset(): void`, `resetPassword(): void`, `endSessions(): void` | Same names; return `Promise<void>` | Same as in `register-account` |
| Refused link | `resetPassword` returns nothing | Throws `ResetRefusedError` | The caller must know it |
| New method | not in the HLD | `AuthService.checkResetToken(token)` | The link is checked when the page opens; decided |
| `endSessions(a)` | one parameter | optional second parameter for the transaction | D5 |
| Retry | HLD: `AuthService` tries again | `SmtpEmailAdapter` does it | Already so in RA D7 |

## Risks / Trade-offs

- [The server stops after the answer and before the email is sent] → The email is
  lost. The message already says to try again later.
- [An email fails and only the log shows it] → Accepted, because the page must not
  show it. The adapter logs every failure.
- [Somebody asks again and again for a link for another person, who gets many
  emails and whose older links stop working] → The limit per IP address makes it
  slow, and the newest link always works.
- [The registration form still shows that an email is in use (FR 1.2)] → Accepted
  by the SRS. This change adds no second way to find out.
- [A login with the old password that runs in the same moment as the reset can
  stay logged in] → Accepted. The time is a fraction of a second, and this login
  ends like every other one.
- [Another account is logged in in the browser where the link is opened] → After
  the reset, the login page leads to the start page of that other account
  (`login-and-sessions`). The new password is saved anyway. Accepted as rare.
- [The secret is in the address of the page and in the browser history] → It works
  once and for 60 minutes, and the page loads nothing from other websites.
- [`auth.service.ts` and `auth.controller.ts` are edited by both server groups] →
  The two groups are built one after the other.

## Migration Plan

1. Merge the groups in the order of `tasks.md`. Until client group 5 is merged,
   nobody can reach the new pages, so nothing half-finished is visible.
2. There is no migration and no new setting.
3. Rollback: revert the pull requests. Links that were already sent then lead to
   "Page not found".
