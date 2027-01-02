import { describe, expect, it, vi } from 'vitest'
import { getJson } from './getJson.ts'
import { postJson } from './postJson.ts'
import { REQUEST_FAILED } from './request.ts'

function stubFetch(status: number, body: unknown) {
  const fetchStub = vi.fn<typeof fetch>(async () =>
    Response.json(body, { status }),
  )
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

describe('getJson', () => {
  it('sends a GET request without a body', async () => {
    const fetchStub = stubFetch(200, {})

    await getJson('/api/auth/session')

    expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/api/auth/session', {
      method: 'GET',
    })
  })
})

describe.each([
  ['getJson', () => getJson('/api/x')],
  ['postJson', () => postJson('/api/x', {})],
])('answers of %s', (_name, send) => {
  it('returns the data of a 200 answer', async () => {
    const data = { username: 'anna_k', role: 'USER' }
    stubFetch(200, data)

    expect(await send()).toEqual({ data })
  })

  it('returns the field errors of a 400 answer', async () => {
    const errors = { nameOrEmail: ['This field is required.'] }
    stubFetch(400, { errors })

    expect(await send()).toEqual({ errors })
  })

  it.each([
    [400, 'invalid_token'],
    [401, 'wrong_credentials'],
    [401, 'not_logged_in'],
    [401, 'session_expired'],
    [403, 'account_banned'],
    [403, 'email_not_verified'],
    [429, 'too_many_attempts'],
    [503, 'email_not_sent'],
  ])('returns the code of a %i answer with "%s"', async (status, error) => {
    stubFetch(status, { error })

    expect(await send()).toEqual({ error })
  })

  it.each([
    [401, 'Unauthorized'],
    [403, 'Forbidden'],
    [429, 'Too Many Requests'],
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
