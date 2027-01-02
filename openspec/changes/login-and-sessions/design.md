# Design

## Context

This change builds on `register-account`; its decisions D1 to D11 stay valid
and are quoted here as "RA D9" and so on. What `main` has today:

- `Account.checkPassword`, the column `banned`, `User.emailVerified` and the
  column `role`. The table `account` needs no change.
- `AuthService.register` and `POST /api/auth/register`. `verifyEmail`,
  `requestVerificationEmail` and their endpoints are group 6 of
  `register-account` and are not in `main` yet. That group edits
  `auth.service.ts` and `auth.controller.ts`, and so does this change.
- No guard: every endpoint is open. `GET /api` is a sample from the skeleton.
- In the client, `postJson` returns `data`, `errors` or an `error` code, and
  knows only the codes `invalid_token` and `email_not_sent`. `LoginPage` is a
  placeholder. There is no helper for `GET`.
- The e2e tests send all requests from one IP address, and
  `register.e2e-spec.ts` sends many more than 5 registrations per minute.

The requirements are in `specs/login`, `specs/sessions` and
`specs/request-limits`.

## Goals / Non-Goals

**Goals:**

- One fixed REST contract (D6), so both tracks can work at the same time.
- New endpoints need a login by default, so that a tracker endpoint cannot be
  left open by mistake.
- Make banning (FR 9.9) and password reset easy to add: all sessions of an
  account can be found and deleted by `account_id`.

**Non-Goals:**

- No check of tracker roles or Administrator permissions.
- No state library in the client.
- No sharing of the rate limit counters between several servers.

## Decisions

### D1 Sessions with `@nestjs/authentication`

The server uses Nest's own package `@nestjs/authentication` (1.1), with a cookie
session and no JWT. It creates the random secret, stores only its SHA-256,
sets and clears the cookie, deletes the old session of the browser at a new
login, refuses a login sent from another website, and has a global guard.

Alternatives considered: `express-session` with `connect-pg-simple` needs two
packages and an own guard, and stores the session as JSON, so finding all
sessions of an account is harder. Our own code would be short, but it is
security code that we would have to get right and maintain.

Settings, in `server/src/account/session.options.ts`:

| Setting | Value | Why |
|---------|-------|-----|
| `idleTtl` | `30m` | NFR-06 |
| `touchInterval` | `0` | Every request restarts the 30 minutes. The default writes only once per minute |
| `absoluteTtl` | `7d` | The package always has an upper limit. See the deviations |
| `cookie.secure` | `true` if `APP_URL` starts with `https:` | Safari does not accept a `Secure` cookie on `http://localhost` |
| `trustedOrigins` | the origin of `APP_URL` | The Vite proxy changes the `Host` header, so the check of the origin needs the real address |
| `metadata` | not set | No IP address or browser name is stored (NFR-07) |

The cookie is `HttpOnly`, `SameSite=Lax` and `Path=/`. Its name is `__Host-sid`
over HTTPS and `sid` in development.

### D2 Table `session` and its store

| Column | Type | Notes |
|--------|------|-------|
| `id` | varchar(64), primary key | SHA-256 of the secret in the cookie |
| `account_id` | integer | FK to `account`, `ON DELETE CASCADE`, indexed |
| `created_at` | timestamptz | |
| `last_active_at` | timestamptz | start of the 30 minutes |
| `expires_at` | timestamptz | `created_at` + 7 days |

`Session` is a TypeORM entity. `SessionStore` (`session.store.ts`) implements
the store interface of the package and registers itself with
`AuthenticationStorage`. Three rules of that interface matter:

- Recording activity is one conditional `UPDATE`, so a request that runs while
  the person logs out cannot bring the session back.
- Deleting returns whether a row was deleted.
- `createSession` also deletes rows whose `expires_at` has passed. So no
  scheduled job is needed.

The package uses strings as user ids; the store converts them to and from the
integer `account_id`. The second-factor state and `metadata` of the package are
not stored, because we do not use them. For the same reason, and because of the
integer ids, the package's ready-made store tests do not fit. We write our own.

### D3 Every endpoint needs a login by default

The guard of the package is global. `SessionAuth` (`session-auth.provider.ts`)
loads the `Account` of the session on every request, so a deleted account is
logged out at once.

Open endpoints are marked with `@Authenticate({ optional: true })`, **not** with
`@Public()`. With `@Public()` the guard does not look at the cookie at all, and
the request would not restart the 30 minutes. `AuthController` gets this mark on
the class, so the endpoints of `register-account` group 6 are open as well,
whichever pull request is merged first. `GET /api` gets it too.

`GET /api/auth/session` and `POST /api/auth/logout` need a login. They live in a
new `SessionController`, so `AuthController` stays fully open.

### D4 "Time out" or "not logged in"

The client must show the time-out message only after a time-out, so the server
has to tell both cases apart. `SessionErrorFilter` handles the guard's 401
(`errorCode` is `missing_credentials`):

- The request has no session cookie: `401 { error: "not_logged_in" }`.
- The request has a session cookie, but no session belongs to it any more:
  `401 { error: "session_expired" }`, and the answer clears the cookie.

This works because logging out clears the cookie, and the cookie lives longer
(7 days) than the 30 minutes. It also works after the expired row was deleted.
A later change that ends sessions in another way (ban, password reset) has to
decide whether this message fits.

### D5 Login and logout

`AuthService.login(nameOrEmail, password)`:

1. Remove spaces around `nameOrEmail`. If it contains `@`, look for the
   lowercase email, otherwise for `lower(username)`. Usernames cannot contain
   `@` (RA, FR 1.1), so there is never a doubt.
2. Check the password. If there is no account, check it against a fixed dummy
   hash with the same scrypt settings, so that both cases take about the same
   time.
3. Wrong: throw `LoginRefusedError('wrong_credentials')`.
4. Banned: throw `LoginRefusedError('account_banned')`.
5. A `User` with `emailVerified = false`: throw
   `LoginRefusedError('email_not_verified')`. An `Administrator` has no such
   field and skips this step.
6. Start the session with `SignInService.signIn` and return the `Account`.

`AuthService.logout()` calls `SignInService.signOut()`. The package knows the
current request, so the method needs no parameter, as in the HLD. It ends only
the session of this browser. `AuthService.endSessions(a)` from the HLD comes with
banning.

### D6 REST contract

This contract is fixed. To change it, both tracks must agree first.

| Method and path | Login needed | Body | Answers |
|-----------------|--------------|------|---------|
| `POST /api/auth/login` | no | `{ nameOrEmail, password }` | `200 { username, role }`; `400 { errors }`; `401 { error: "wrong_credentials" }`; `403 { error: "account_banned" }`; `403 { error: "email_not_verified" }`; `429 { error: "too_many_attempts" }` |
| `GET /api/auth/session` | yes | – | `200 { username, role }` |
| `POST /api/auth/logout` | yes | `{}` | `200 {}` |
| `POST /api/auth/register` | no | as in RA D9 | also `429 { error: "too_many_attempts" }` |
| `POST /api/auth/verification-email` | no | as in RA D9 | also `429 { error: "too_many_attempts" }` |

- `role` is `"USER"` or `"ADMINISTRATOR"`.
- `errors` has the keys `nameOrEmail` and `password`, each with
  `["This field is required."]`, for missing, empty or non-string fields.
- Every endpoint that needs a login can answer
  `401 { error: "not_logged_in" }` or `401 { error: "session_expired" }`. This
  is also true for all later endpoints.
- A 429 also has the header `Retry-After` with the seconds to wait.
- A successful login sets the session cookie. Logging out and
  `session_expired` clear it.
- The server sends codes, and the client turns them into texts. Only errors
  next to a field come as text from the server, as in RA D6.

`POST /api/auth/verify-email` has no limit: its secret cannot be guessed.

### D7 Rate limits

`ThrottlerModule` from `@nestjs/throttler`, with its default counters in memory.
`RateLimitGuard` extends `ThrottlerGuard` and only changes the 429 body to the
one of D6. It is set on the three handlers with `@UseGuards` and `@Throttle`
(10, 5 and 5 per 60 seconds), not globally, so other endpoints have no limit.
The package counts per handler and IP address. After the limit is passed, it
refuses everything from that address for 60 seconds. IPv6 addresses of one `/64`
network share a counter (the default of the package), because one person often
has a whole `/64` and could change the address to avoid the limits.

E2e tests: `createTestApp()` replaces the counters with one that never refuses,
so the existing registration tests keep working. `createTestApp({ rateLimits:
true })` keeps the real one, for the tests of the limits.

### D8 Client

Files in `client/src`:

| File | Use |
|------|-----|
| `api/request.ts` | Shared code of `postJson` and the new `getJson`; knows the codes of D6 |
| `session/session.ts` | Type `SessionInfo`, `homePath(role)` and `toLogin(error)` |
| `session/RequireSession.tsx` | Route wrapper for inner pages |
| `session/LogoutButton.tsx` | Logs out and opens `/login` |
| `pages/HomePage.tsx`, `pages/AdminPage.tsx` | Placeholder pages at `/home` and `/admin` |

- `postJson` keeps its path and its result type, so the finished pages and
  their tests do not change.
- `RequireSession` takes the needed role and calls `GET /api/auth/session` on
  every navigation to an inner page. It shows nothing until the first answer,
  so an inner page is never visible to a Visitor. Another role leads to
  `homePath(role)`. On a network error it shows "Something went wrong. Please
  try again later." and does not log out.
- `toLogin(error)` is the one place that handles `not_logged_in` and
  `session_expired`. It opens `/login`, for `session_expired` with the router
  state `{ timedOut: true }`. Later pages use it for their own requests.
- `LoginPage` also calls `GET /api/auth/session` when it opens. If it gets a
  person, it opens `homePath(role)`. If it gets `session_expired` or was opened
  with `timedOut`, it shows the time-out message. The form is visible from the
  start, so a slow server does not block the login.
- All redirects replace the history entry, so the back button does not go in
  circles.
- After a refused login the password is emptied and its field gets the focus.
  Messages use `PageMessage`, so screen readers announce them.

Texts:

| Code | Text |
|------|------|
| `wrong_credentials` | Wrong username, email or password. |
| `account_banned` | Your account is banned. You cannot log in. |
| `email_not_verified` | Please verify your email first. (with the link "Send a new link") |
| `session_expired` | Time out. Please log in again. |
| `too_many_attempts` | Too many attempts. Please try again in a minute. |
| anything else | Something went wrong. Please try again later. |

### D9 Tests

- Server e2e tests cover the table, the guard, login, logout and the limits on
  the real test database. To test time-outs they move `last_active_at` into the
  past with SQL, so no test waits.
- Server unit tests cover the login body schema and the session settings.
- Client tests stub `fetch` with the answers of D6.
- The last group checks both sides together by hand, also in Safari.

### Deviations from the SRS and HLD

| What | SRS/HLD | This design | Why |
|------|---------|-------------|-----|
| Async methods | `login(): Account`, `logout(): void` | Same names and parameters; return `Promise<...>` | Same as in `register-account` |
| Refused login | `login` returns an `Account` | Throws `LoginRefusedError` with a code | There are three reasons for a refusal |
| New class and table | no `Session` in the HLD | `Session`, table `session` | Decided: sessions are stored in PostgreSQL |
| New helper classes | not in the HLD | `SessionStore`, `SessionAuth`, `SessionController`, `SessionErrorFilter`, `RateLimitGuard` | Needed by NestJS and the two packages |
| Rate limits | no requirement | 10, 5 and 5 requests per minute | Decided by the team |
| IPv6 addresses | `specs/request-limits`: per IP address | All addresses of one `/64` network count as one | One person often has a whole `/64` |
| Longest login | NFR-06 has only the 30 minutes | A login also ends after 7 days, even with activity | The package needs a limit. It needs 7 days without a 30-minute break, so nobody should notice |
| `endSessions` | method of `AuthService` | Not built yet | Belongs to banning (FR 9.9) |

## Risks / Trade-offs

- [Behind a reverse proxy all people seem to have the same IP address, so 10
  logins per minute would be the limit for everybody] → In development this is
  fine. The deployment change must set Express' `trust proxy` to the real
  number of proxies. Never set it to `true`, because then anybody can invent an
  address.
- [People in one network, such as a university, share an IP address and its
  limit] → Accepted. The waiting time is one minute.
- [The counters are in memory: a restart clears them] → Accepted for one server.
  The package allows another store later.
- [One database write per request, because every request restarts the 30
  minutes] → It is an update by primary key. If it gets slow, a
  `touchInterval` of a few seconds is enough.
- [Requests that the client sends on its own, such as loading notifications
  every minute, would keep a login alive forever] → There are none in this
  change. A later change that adds them must handle this.
- [Closing the browser does not log out; the login stays for up to 30 minutes]
  → That is NFR-06. "Log out" is there for shared devices.
- [Each login uses about 128 MiB for the password check for a moment] → The
  limit of 10 logins per minute per address also helps here.
- [The server groups and group 6 of `register-account` edit the same files] →
  The groups that touch `auth.service.ts` wait for group 6 (`tasks.md`).

## Migration Plan

1. Merge the groups in the order of `tasks.md`. Until the login page is merged,
   the placeholder stays; nothing that works today breaks.
2. After pulling server group 1, run `npm ci` and `npm run migration:run` in
   `server/`.
3. Rollback: `npm run migration:revert` drops the table `session`. Everybody is
   logged out; accounts are not touched.
