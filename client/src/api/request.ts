/** Error messages per form field, as the server sends them. */
export type FieldErrors = Record<string, string[]>

/** The `error` of every failure for which the server gave no code of its own. */
export const REQUEST_FAILED = 'request_failed'

/**
 * Exactly one of:
 * - `data`: the request succeeded
 * - `errors`: the server refused the input (400) and names the fields
 * - `error`: any other failure, as a code. This is the server's own code
 *   where it sends one (see `SERVER_CODES`), otherwise `REQUEST_FAILED`.
 *
 * Check with `'data' in result` and `'errors' in result`.
 */
export type RequestResult<T> =
  | { data: T }
  | { errors: FieldErrors }
  | { error: string }

/**
 * The shared part of `getJson`, `postJson`, `putJson` and `deleteJson`. Never
 * throws: every failure is part of the result.
 */
export async function request<T>(
  url: string,
  init: RequestInit,
): Promise<RequestResult<T>> {
  try {
    const response = await fetch(url, init)
    const answer: unknown = await response.json()

    if (response.ok) {
      return { data: answer as T }
    }
    if (response.status === 400 && hasFieldErrors(answer)) {
      return { errors: answer.errors }
    }
    return { error: errorCode(answer) }
  } catch {
    // No connection, or an answer that is not JSON (for example from a proxy).
    return { error: REQUEST_FAILED }
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function hasFieldErrors(answer: unknown): answer is { errors: FieldErrors } {
  return isObject(answer) && isObject(answer.errors)
}

// Only these codes are part of the REST contract (register-account D9,
// login-and-sessions D6 and application-tracker D1). Nest's own error answers
// also have an `error` text, such as "Internal Server Error".
const SERVER_CODES = [
  'invalid_token',
  'email_not_sent',
  'wrong_credentials',
  'account_banned',
  'email_not_verified',
  'too_many_attempts',
  'not_logged_in',
  'session_expired',
  'not_found',
  'no_permission',
]

function errorCode(answer: unknown): string {
  if (
    isObject(answer) &&
    typeof answer.error === 'string' &&
    SERVER_CODES.includes(answer.error)
  ) {
    return answer.error
  }
  return REQUEST_FAILED
}
