import { REQUEST_FAILED, type RequestResult } from '../api/request.ts'

// The server reports a time-out only once. The request next to it can already
// get `not_logged_in`, so the time-out comes first here.
const ERROR_ORDER = [
  'session_expired',
  'not_logged_in',
  'not_found',
  'no_permission',
]

/** The one error to show when two requests can fail in different ways. */
export function mainError(results: RequestResult<unknown>[]): string {
  const errors = results.map((result) => 'error' in result && result.error)
  return ERROR_ORDER.find((code) => errors.includes(code)) ?? REQUEST_FAILED
}
