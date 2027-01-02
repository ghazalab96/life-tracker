import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, useNavigate } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const TIMED_OUT = 'Time out. Please log in again.'
const FAILED = 'Something went wrong. Please try again later.'

type Answer = () => Promise<Response>

const answer =
  (status: number, body: unknown): Answer =>
  async () =>
    Response.json(body, { status })
const noConnection: Answer = async () => {
  throw new TypeError('Failed to fetch')
}

/**
 * Stubs a server on which `person` is logged in, and returns the stub of the
 * logout. As on the real server, every answer except a failure ends the login.
 */
function stubServer(person: unknown, logout: Answer) {
  let loggedIn = true
  const logoutStub = vi.fn<typeof fetch>(async () => {
    const response = await logout()
    loggedIn = response.status >= 500
    return response
  })
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, init) => {
      switch (`${init?.method} ${url}`) {
        case 'GET /api/auth/session':
          return loggedIn
            ? Response.json(person)
            : Response.json({ error: 'not_logged_in' }, { status: 401 })
        case 'GET /api/trackers':
          return Response.json({ trackers: [] })
        case 'POST /api/auth/logout':
          return logoutStub(url, init)
        default:
          throw new Error(`Unexpected request: ${init?.method} ${url}`)
      }
    }),
  )
  return logoutStub
}

function BackButton() {
  const navigate = useNavigate()
  return <button onClick={() => navigate(-1)}>Test back</button>
}

/** Opens the page twice, so that "back" leads to an inner page again. */
async function openPage(path: string, title: string) {
  render(
    <MemoryRouter initialEntries={[path, path]}>
      <App />
      <BackButton />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: title })
}

const logOutButton = () => screen.getByRole('button', { name: 'Log out' })
const findLoginPage = () => screen.findByRole('heading', { name: 'Log in' })

describe.each([
  ['/home', 'Home', { username: 'anna_k', role: 'USER' }],
  ['/admin', 'Administrator area', { username: 'boss', role: 'ADMINISTRATOR' }],
])('"Log out" on %s', (path, title, person) => {
  it.each([
    ['a logout', answer(200, {})],
    ['"not_logged_in"', answer(401, { error: 'not_logged_in' })],
  ])('opens the login page without a message after %s', async (_name, logout) => {
    const logoutStub = stubServer(person, logout)
    await openPage(path, title)

    await userEvent.click(logOutButton())

    expect(await findLoginPage()).toBeInTheDocument()
    expect(screen.queryByText(TIMED_OUT)).not.toBeInTheDocument()
    expect(logoutStub).toHaveBeenCalledOnce()
    expect(logoutStub.mock.calls[0][1]?.body).toBe('{}')
  })

  it('opens the login page with the time-out message', async () => {
    stubServer(person, answer(401, { error: 'session_expired' }))
    await openPage(path, title)

    await userEvent.click(logOutButton())

    expect(await findLoginPage()).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })

  it.each([
    ['no connection', noConnection],
    ['a server error', answer(500, { statusCode: 500 })],
  ])('keeps the page and shows the general message for %s', async (_name, logout) => {
    stubServer(person, logout)
    await openPage(path, title)

    await userEvent.click(logOutButton())

    const message = await screen.findByText(FAILED)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
    expect(logOutButton()).toBeEnabled()
  })

  it('shows the login page when going back after a logout', async () => {
    stubServer(person, answer(200, {}))
    await openPage(path, title)
    await userEvent.click(logOutButton())
    await findLoginPage()

    await userEvent.click(screen.getByRole('button', { name: 'Test back' }))

    expect(await findLoginPage()).toBeInTheDocument()
    expect(screen.queryByText(TIMED_OUT)).not.toBeInTheDocument()
  })
})

it('blocks a second click while the request runs', async () => {
  let send!: (response: Response) => void
  const logoutStub = stubServer(
    { username: 'anna_k', role: 'USER' },
    () => new Promise((resolve) => (send = resolve)),
  )
  await openPage('/home', 'Home')

  await userEvent.click(logOutButton())
  expect(logOutButton()).toBeDisabled()
  await userEvent.click(logOutButton())
  expect(logoutStub).toHaveBeenCalledOnce()

  send(Response.json({}))
  await waitFor(() =>
    expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull(),
  )
})
