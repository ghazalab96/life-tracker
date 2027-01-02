export type Role = 'USER' | 'ADMINISTRATOR'

/** Who is logged in. The answer of a login and of `GET /api/auth/session`. */
export type SessionInfo = {
  username: string
  role: Role
}

/** The start page of each role. */
export function homePath(role: Role): string {
  return role === 'ADMINISTRATOR' ? '/admin' : '/home'
}

/** The router state with which the login page shows the time-out message. */
export type LoginState = { timedOut: true }

export type LoginRedirect = {
  to: '/login'
  replace: true
  state?: LoginState
}

/**
 * The way to the login page when `error` says that nobody is logged in (any
 * more), and `undefined` for every other error.
 *
 * Use it as `<Navigate {...redirect} />` or `navigate(redirect.to, redirect)`.
 */
export function toLogin(error: string): LoginRedirect | undefined {
  switch (error) {
    case 'not_logged_in':
      return { to: '/login', replace: true }
    case 'session_expired':
      return { to: '/login', replace: true, state: { timedOut: true } }
    default:
      return undefined
  }
}
