import { request, type RequestResult } from './request.ts'

/**
 * Replaces data with `body`, sent as JSON. Never throws: every failure is part
 * of the result.
 */
export function putJson<T>(
  url: string,
  body: unknown,
): Promise<RequestResult<T>> {
  return request<T>(url, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
