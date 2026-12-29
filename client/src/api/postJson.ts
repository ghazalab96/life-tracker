/** Error messages per form field, as the server sends them. */
export type FieldErrors = Record<string, string[]>

/** The `error` of every failure for which the server gave no code of its own. */
export const REQUEST_FAILED = 'request_failed'

/**
 * Exactly one of:
 * - `data`: the request succeeded
 * - `errors`: the server refused the input (400) and names the fields
 * - `error`: any other failure, as a code. This is the server's own code
 *   where it sends one (`invalid_token`, `email_not_sent`), otherwise
 *   `REQUEST_FAILED`.
 *
 * Check with `'data' in result` and `'errors' in result`.
 */
export type PostResult<T> =
  | { data: T }
  | { errors: FieldErrors }
  | { error: string }

/** Sends `body` as JSON. Never throws: every failure is part of the result. */
export async function postJson<T>(
  url: string,
  body: unknown,
): Promise<PostResult<T>> {
  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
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

// Only these codes are part of the REST contract (design D9). Nest's own error
// answers also have an `error` text, such as "Internal Server Error".
const SERVER_CODES = ['invalid_token', 'email_not_sent']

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
