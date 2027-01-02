import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const TIMED_OUT = 'Time out. Please log in again.'
const FAILED = 'Something went wrong. Please try again later.'

const USER = { username: 'anna_k', role: 'USER' }
const ADMINISTRATOR = { username: 'boss', role: 'ADMINISTRATOR' }

type Answer = () => Promise<Response>

const answer =
  (status: number, body: unknown): Answer =>
  async () =>
    Response.json(body, { status })
const noConnection: Answer = async () => {
  throw new TypeError('Failed to fetch')
}
const notLoggedIn = answer(401, { error: 'not_logged_in' })
const expired = answer(401, { error: 'session_expired' })

/**
 * Gives the answers one after the other; the last one stays. Returns the stub
 * of the session, which does not count the home page's request for trackers.
 */
function stubSession(...answers: Answer[]) {
  const fetchStub = vi.fn<typeof fetch>(async (url, init) => {
    if (`${init?.method} ${url}` !== 'GET /api/auth/session') {
      throw new Error(`Unexpected request: ${init?.method} ${url}`)
    }
    return (answers.length > 1 ? answers.shift()! : answers[0])()
  })
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, init) =>
      url === '/api/trackers'
        ? Response.json({ trackers: [] })
        : fetchStub(url, init),
    ),
  )
  return fetchStub
}

function openApp(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Link to="/home">Test link to home</Link>
    </MemoryRouter>,
  )
}

const heading = (name: string) => screen.queryByRole('heading', { name })
const findHeading = (name: string) => screen.findByRole('heading', { name })

const PAGES = [
  ['/home', 'Home', USER, 'You have no trackers yet.'],
  [
    '/admin',
    'Administrator area',
    ADMINISTRATOR,
    'The tools for Administrators will be here soon.',
  ],
] as const

describe.each(PAGES)('%s', (path, title, person, text) => {
  it('shows the page with the username and a short text', async () => {
    stubSession(answer(200, person))
    openApp(path)

    expect(await findHeading(title)).toBeInTheDocument()
    expect(screen.getByText(person.username)).toBeInTheDocument()
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeEnabled()
  })

  it('leads a Visitor to the login page and never shows the page', async () => {
    let send!: (response: Response) => void
    stubSession(() => new Promise((resolve) => (send = resolve)), notLoggedIn)
    openApp(path)
    await waitFor(() => expect(fetch).toHaveBeenCalledOnce())
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()

    // Notices the inner page even if it is only there for a moment.
    const seen: string[] = []
    const observer = new MutationObserver(() =>
      seen.push(document.body.textContent),
    )
    observer.observe(document.body, { childList: true, subtree: true })
    send(Response.json({ error: 'not_logged_in' }, { status: 401 }))

    expect(await findHeading('Log in')).toBeInTheDocument()
    observer.disconnect()
    expect(seen.join()).not.toContain('You are logged in as')
    expect(screen.queryByText(TIMED_OUT)).not.toBeInTheDocument()
  })

  it('leads to the login page with the time-out message', async () => {
    // The server clears the cookie with its first answer, so the login page
    // knows about the time-out only from the router state.
    stubSession(expired, notLoggedIn)
    openApp(path)

    expect(await findHeading('Log in')).toBeInTheDocument()
    await waitFor(() => expect(fetch).toHaveBeenCalledTimes(2))
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })

  it.each([
    ['no connection', noConnection],
    ['a server error', answer(500, { statusCode: 500 })],
  ])('shows the general message for %s', async (_name, failure) => {
    stubSession(failure)
    openApp(path)

    const message = await screen.findByText(FAILED)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(heading(title)).not.toBeInTheDocument()
    expect(heading('Log in')).not.toBeInTheDocument()
  })
})

describe('the other role', () => {
  it('leads a User from the Administrator area to the home page', async () => {
    stubSession(answer(200, USER))
    openApp('/admin')

    expect(await findHeading('Home')).toBeInTheDocument()
    expect(heading('Administrator area')).not.toBeInTheDocument()
  })

  it('leads an Administrator from the home page to the Administrator area', async () => {
    stubSession(answer(200, ADMINISTRATOR))
    openApp('/home')

    expect(await findHeading('Administrator area')).toBeInTheDocument()
    expect(heading('Home')).not.toBeInTheDocument()
  })
})

it('asks again on every navigation to an inner page', async () => {
  const fetchStub = stubSession(answer(200, USER), expired, notLoggedIn)
  openApp('/home')
  await findHeading('Home')
  expect(fetchStub).toHaveBeenCalledOnce()

  await userEvent.click(screen.getByRole('link', { name: 'Test link to home' }))

  expect(await findHeading('Log in')).toBeInTheDocument()
  expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
})
