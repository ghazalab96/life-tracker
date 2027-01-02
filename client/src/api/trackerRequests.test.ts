import { describe, expect, it, vi } from 'vitest'
import { deleteJson } from './deleteJson.ts'
import { getJson } from './getJson.ts'
import { postJson } from './postJson.ts'
import { putJson } from './putJson.ts'
import { REQUEST_FAILED } from './request.ts'

function stubFetch(status: number, body: unknown) {
  const fetchStub = vi.fn<typeof fetch>(async () =>
    Response.json(body, { status }),
  )
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

describe('putJson', () => {
  it('puts the body as JSON', async () => {
    const fetchStub = stubFetch(200, {})

    await putJson('/api/trackers/1/applications/2/status', {
      status: 'APPLIED',
      applicationDate: null,
    })

    expect(fetchStub).toHaveBeenCalledExactlyOnceWith(
      '/api/trackers/1/applications/2/status',
      {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: '{"status":"APPLIED","applicationDate":null}',
      },
    )
  })
})

describe('deleteJson', () => {
  it('sends a DELETE request without a body', async () => {
    const fetchStub = stubFetch(200, {})

    await deleteJson('/api/trackers/1/applications/2')

    expect(fetchStub).toHaveBeenCalledExactlyOnceWith(
      '/api/trackers/1/applications/2',
      { method: 'DELETE' },
    )
  })
})

describe.each([
  ['getJson', () => getJson('/api/x')],
  ['postJson', () => postJson('/api/x', {})],
  ['putJson', () => putJson('/api/x', {})],
  ['deleteJson', () => deleteJson('/api/x')],
])('answers of %s for trackers', (_name, send) => {
  it('returns the data of a 200 answer', async () => {
    stubFetch(200, { id: 2 })

    expect(await send()).toEqual({ data: { id: 2 } })
  })

  it('returns the field errors of a 400 answer', async () => {
    const errors = { applicationDate: ['This field is required.'] }
    stubFetch(400, { errors })

    expect(await send()).toEqual({ errors })
  })

  it.each([
    [401, 'not_logged_in'],
    [401, 'session_expired'],
    [403, 'no_permission'],
    [404, 'not_found'],
  ])('returns the code of a %i answer with "%s"', async (status, error) => {
    stubFetch(status, { error })

    expect(await send()).toEqual({ error })
  })

  it.each([
    [403, 'Forbidden'],
    [404, 'Not Found'],
  ])('returns the general error for a %i answer with "%s"', async (status, error) => {
    stubFetch(status, { statusCode: status, error })

    expect(await send()).toEqual({ error: REQUEST_FAILED })
  })

  it('returns the general error when the network fails', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })

    expect(await send()).toEqual({ error: REQUEST_FAILED })
  })
})
