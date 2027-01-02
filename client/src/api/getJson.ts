import { request, type RequestResult } from './request.ts'

/** Asks for JSON. Never throws: every failure is part of the result. */
export function getJson<T>(url: string): Promise<RequestResult<T>> {
  return request<T>(url, { method: 'GET' })
}
