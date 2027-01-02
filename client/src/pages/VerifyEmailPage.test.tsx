import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const VERIFIED = 'Your email is verified. You can now log in.'
const REFUSED = 'This link has expired or was already used.'

// In Strict Mode, like main.tsx, because it runs every effect twice.
function openPage(path: string) {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </StrictMode>,
  )
}

function stubFetch(answer: () => Promise<Response>) {
  const fetchStub = vi.fn<typeof fetch>(answer)
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

function stubAnswer(status: number, body: unknown) {
  return stubFetch(async () => Response.json(body, { status }))
}

const link = (name: string) => screen.queryByRole('link', { name })

describe('verification page', () => {
  it('posts the token of the link exactly once', async () => {
    const fetchStub = stubAnswer(200, { verified: true })
    openPage('/verify-email?token=abc-123_X')

    await screen.findByText(VERIFIED)

    expect(fetchStub).toHaveBeenCalledOnce()
    const [url, request] = fetchStub.mock.calls[0]
    expect(url).toBe('/api/auth/verify-email')
    expect(JSON.parse(request?.body as string)).toEqual({ token: 'abc-123_X' })
  })

  it('shows a busy state, then the result in the same live region', async () => {
    let answer!: (response: Response) => void
    stubFetch(() => new Promise((resolve) => (answer = resolve)))
    openPage('/verify-email?token=abc')

    const region = screen
      .getByText('Verifying your email…')
      .closest('[aria-live="polite"]')
    expect(region).toBeInTheDocument()
    expect(link('Go to the login page')).not.toBeInTheDocument()
    expect(link('Send a new link')).not.toBeInTheDocument()

    answer(Response.json({ verified: true }))

    expect(region).toContainElement(await screen.findByText(VERIFIED))
    expect(screen.queryByText('Verifying your email…')).not.toBeInTheDocument()
  })

  it('leads to the login page after a valid link', async () => {
    stubAnswer(200, { verified: true })
    openPage('/verify-email?token=abc')
    await screen.findByText(VERIFIED)
    expect(link('Send a new link')).not.toBeInTheDocument()

    // The login page asks who is logged in as soon as it opens.
    stubAnswer(401, { error: 'not_logged_in' })
    await userEvent.click(link('Go to the login page')!)

    expect(screen.getByRole('heading', { name: 'Log in' })).toBeInTheDocument()
  })

  it('offers a new link when the server refuses the token', async () => {
    stubAnswer(400, { error: 'invalid_token' })
    openPage('/verify-email?token=used')
    await screen.findByText(REFUSED)
    expect(link('Go to the login page')).not.toBeInTheDocument()

    await userEvent.click(link('Send a new link')!)

    expect(
      screen.getByRole('heading', { name: 'Send a new link' }),
    ).toBeInTheDocument()
  })

  it.each(['/verify-email', '/verify-email?token='])(
    'refuses %s without a request',
    (path) => {
      const fetchStub = stubAnswer(200, { verified: true })
      openPage(path)

      expect(screen.getByText(REFUSED)).toBeInTheDocument()
      expect(link('Send a new link')).toBeInTheDocument()
      expect(fetchStub).not.toHaveBeenCalled()
    },
  )

  it('does not call the link expired when the server fails', async () => {
    stubAnswer(500, { statusCode: 500, message: 'Internal server error' })
    openPage('/verify-email?token=abc')

    expect(
      await screen.findByText('Something went wrong. Please try again later.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(REFUSED)).not.toBeInTheDocument()
  })
})
