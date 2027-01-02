import { request, type RequestResult } from './request.ts'

/**
 * Deletes what is at `url`. The server answers with `{}`. Never throws: every
 * failure is part of the result.
 */
export function deleteJson(
  url: string,
): Promise<RequestResult<Record<string, never>>> {
  return request(url, { method: 'DELETE' })
}
