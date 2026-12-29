import { describe, expect, it, vi } from 'vitest'
import { postJson, REQUEST_FAILED } from './postJson.ts'

function stubFetch(status: number, body: unknown) {
  const fetchStub = vi.fn<typeof fetch>(async () =>
    Response.json(body, { status }),
  )
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

describe('postJson', () => {
  it('posts the body as JSON', async () => {
    const fetchStub = stubFetch(200, {})

    await postJson('/api/auth/verify-email', { token: 'abc' })

    expect(fetchStub).toHaveBeenCalledExactlyOnceWith('/api/auth/verify-email', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"token":"abc"}',
    })
  })

  it.each([200, 201, 202])('returns the data of a %i answer', async (status) => {
    stubFetch(status, { emailSent: true })

    expect(await postJson('/api/x', {})).toEqual({ data: { emailSent: true } })
  })

  it('returns the field errors of a 400 answer', async () => {
    const errors = {
      username: ['This username is already in use.'],
      email: ['Enter a valid email address.'],
    }
    stubFetch(400, { errors })

    expect(await postJson('/api/x', {})).toEqual({ errors })
  })

  it.each([
    [400, 'invalid_token'],
    [503, 'email_not_sent'],
  ])('returns the code of a %i answer with "%s"', async (status, error) => {
    stubFetch(status, { error })

    expect(await postJson('/api/x', {})).toEqual({ error })
  })

  it.each([
    [500, { statusCode: 500, message: 'Internal server error' }],
    [503, { statusCode: 503, error: 'Service Unavailable' }],
    [400, { statusCode: 400, error: 'Bad Request' }],
    [404, { statusCode: 404, error: 'Not Found' }],
  ])('returns the general error for other %i answers', async (status, body) => {
    stubFetch(status, body)

    expect(await postJson('/api/x', {})).toEqual({ error: REQUEST_FAILED })
  })

  it('returns the general error when the answer is not JSON', async () => {
    vi.stubGlobal('fetch', async () => new Response('Bad gateway', { status: 502 }))

    expect(await postJson('/api/x', {})).toEqual({ error: REQUEST_FAILED })
  })

  it('returns the general error when the network fails', async () => {
    vi.stubGlobal('fetch', async () => {
      throw new TypeError('Failed to fetch')
    })

    expect(await postJson('/api/x', {})).toEqual({ error: REQUEST_FAILED })
  })
})
