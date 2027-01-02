import { request, type RequestResult } from './request.ts'

export { REQUEST_FAILED, type FieldErrors } from './request.ts'

export type PostResult<T> = RequestResult<T>

/** Sends `body` as JSON. Never throws: every failure is part of the result. */
export function postJson<T>(
  url: string,
  body: unknown,
): Promise<PostResult<T>> {
  return request<T>(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })
}
