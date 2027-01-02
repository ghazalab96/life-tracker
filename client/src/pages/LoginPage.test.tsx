import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const TIMED_OUT = 'Time out. Please log in again.'
const FAILED = 'Something went wrong. Please try again later.'

const USER = { username: 'anna_k', role: 'USER' }
const ADMINISTRATOR = { username: 'admin', role: 'ADMINISTRATOR' }

type Answer = () => Promise<Response>

const answer =
  (status: number, body: unknown): Answer =>
  async () =>
    Response.json(body, { status })
const noConnection: Answer = async () => {
  throw new TypeError('Failed to fetch')
}
const noAnswerYet: Answer = () => new Promise(() => {})
const notLoggedIn = answer(401, { error: 'not_logged_in' })
const expired = answer(401, { error: 'session_expired' })

/**
 * Stubs both endpoints of the page and returns the stub of the login. After a
 * successful login the session belongs to that person, as on the server.
 */
function stubServer({
  session = notLoggedIn,
  login = noAnswerYet,
}: { session?: Answer; login?: Answer } = {}) {
  let currentSession = session
  const loginStub = vi.fn<typeof fetch>(async () => {
    const response = await login()
    if (response.ok) {
      currentSession = answer(200, await response.clone().json())
    }
    return response
  })
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(async (url, init) => {
      switch (`${init?.method} ${url}`) {
        case 'GET /api/auth/session':
          return currentSession()
        case 'POST /api/auth/login':
          return loginStub(url, init)
        default:
          throw new Error(`Unexpected request: ${init?.method} ${url}`)
      }
    }),
  )
  return loginStub
}

function openLoginPage(state?: unknown) {
  render(
    <MemoryRouter initialEntries={[{ pathname: '/login', state }]}>
      <App />
    </MemoryRouter>,
  )
}

const nameField = () => screen.getByLabelText('Username or email')
const passwordField = () => screen.getByLabelText('Password')
const logInButton = () => screen.getByRole('button', { name: 'Log in' })
const newLink = () => screen.queryByRole('link', { name: 'Send a new link' })

async function logIn(nameOrEmail = 'anna_k', password = 'secret123') {
  await userEvent.type(nameField(), nameOrEmail)
  await userEvent.type(passwordField(), password)
  await userEvent.click(logInButton())
}

/** Lets the answer to `GET /api/auth/session` arrive. */
async function sessionAnswered() {
  await waitFor(() => expect(fetch).toHaveBeenCalled())
  await new Promise((resolve) => setTimeout(resolve))
}

describe('login form', () => {
  it('has both labelled fields and all links, and hides the password', () => {
    stubServer()
    openLoginPage()

    expect(nameField()).toBeInTheDocument()
    expect(passwordField()).toHaveAttribute('type', 'password')
    expect(logInButton()).toBeEnabled()
    expect(
      screen.getByRole('link', { name: 'Forgot password' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Sign up' })).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Send a new verification link' }),
    ).toBeInTheDocument()
  })

  it('marks both empty fields and sends nothing', async () => {
    const loginStub = stubServer()
    openLoginPage()

    await userEvent.click(logInButton())

    expect(nameField()).toHaveAccessibleDescription('This field is required.')
    expect(passwordField()).toHaveAccessibleDescription(
      'This field is required.',
    )
    expect(nameField()).toHaveFocus()
    expect(loginStub).not.toHaveBeenCalled()
  })

  it('marks only the field that is empty', async () => {
    const loginStub = stubServer()
    openLoginPage()
    await userEvent.type(nameField(), 'anna_k')

    await userEvent.click(logInButton())

    expect(nameField()).toBeValid()
    expect(passwordField()).toHaveAccessibleDescription(
      'This field is required.',
    )
    expect(passwordField()).toHaveFocus()
    expect(loginStub).not.toHaveBeenCalled()
  })

  it('sends the input exactly as typed', async () => {
    const loginStub = stubServer()
    openLoginPage()

    await logIn(' Anna@Example.com ', ' pä$$ w0rd ')

    expect(loginStub).toHaveBeenCalledOnce()
    expect(JSON.parse(loginStub.mock.calls[0][1]?.body as string)).toEqual({
      nameOrEmail: ' Anna@Example.com ',
      password: ' pä$$ w0rd ',
    })
  })

  it('blocks a second submit while the request runs', async () => {
    let send!: (response: Response) => void
    const loginStub = stubServer({
      login: () => new Promise((resolve) => (send = resolve)),
    })
    openLoginPage()

    await logIn()
    expect(logInButton()).toBeDisabled()
    await userEvent.type(nameField(), '{Enter}')
    expect(loginStub).toHaveBeenCalledOnce()

    send(Response.json({ error: 'wrong_credentials' }, { status: 401 }))
    await waitFor(() => expect(logInButton()).toBeEnabled())
  })
})

describe('refused login', () => {
  it.each([
    [
      'wrong_credentials',
      answer(401, { error: 'wrong_credentials' }),
      'Wrong username, email or password.',
    ],
    [
      'account_banned',
      answer(403, { error: 'account_banned' }),
      'Your account is banned. You cannot log in.',
    ],
    [
      'email_not_verified',
      answer(403, { error: 'email_not_verified' }),
      'Please verify your email first.',
    ],
    [
      'too_many_attempts',
      answer(429, { error: 'too_many_attempts' }),
      'Too many attempts. Please try again in a minute.',
    ],
    ['a server error', answer(500, { statusCode: 500 }), FAILED],
    ['no connection', noConnection, FAILED],
  ])('shows the text for %s', async (name, login, text) => {
    stubServer({ login })
    openLoginPage()

    await logIn()

    const message = await screen.findByText(text)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(nameField()).toHaveValue('anna_k')
    expect(passwordField()).toHaveValue('')
    expect(passwordField()).toHaveFocus()
    expect(logInButton()).toBeEnabled()
    if (name === 'email_not_verified') {
      expect(newLink()).toBeInTheDocument()
    } else {
      expect(newLink()).not.toBeInTheDocument()
    }
  })

  it('opens the form for a new link with "Send a new link"', async () => {
    stubServer({ login: answer(403, { error: 'email_not_verified' }) })
    openLoginPage()
    await logIn()

    await userEvent.click(
      await screen.findByRole('link', { name: 'Send a new link' }),
    )

    expect(
      screen.getByRole('heading', { name: 'Send a new link' }),
    ).toBeInTheDocument()
  })

  it('shows a field error of the server next to the field', async () => {
    stubServer({
      login: answer(400, {
        errors: { nameOrEmail: ['This field is required.'] },
      }),
    })
    openLoginPage()

    await logIn('   ')

    await waitFor(() => expect(nameField()).toBeInvalid())
    expect(nameField()).toHaveAccessibleDescription('This field is required.')
    expect(nameField()).toHaveFocus()
    expect(passwordField()).toHaveValue('')
  })

  it('removes the old message with the next try', async () => {
    stubServer({ login: answer(401, { error: 'wrong_credentials' }) })
    openLoginPage()
    await logIn()
    const text = 'Wrong username, email or password.'
    await screen.findByText(text)

    await userEvent.click(logInButton())

    expect(screen.queryByText(text)).not.toBeInTheDocument()
  })
})

describe.each([
  ['a User', USER, 'Home'],
  ['an Administrator', ADMINISTRATOR, 'Administrator area'],
])('%s', (_name, person, heading) => {
  it(`gets to "${heading}" after the login`, async () => {
    stubServer({ login: answer(200, person) })
    openLoginPage()

    await logIn()

    expect(
      await screen.findByRole('heading', { name: heading }),
    ).toBeInTheDocument()
  })

  it(`is led to "${heading}" when already logged in`, async () => {
    stubServer({ session: answer(200, person) })
    openLoginPage()

    expect(
      await screen.findByRole('heading', { name: heading }),
    ).toBeInTheDocument()
  })
})

describe('message when the page opens', () => {
  it('shows the time-out message for "session_expired"', async () => {
    stubServer({ session: expired })
    openLoginPage()

    const message = await screen.findByText(TIMED_OUT)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
  })

  it('shows the time-out message for the state "timedOut"', async () => {
    stubServer()
    openLoginPage({ timedOut: true })

    await sessionAnswered()

    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })

  it.each([
    ['"not_logged_in"', notLoggedIn],
    ['no connection', noConnection],
  ])('shows no message for %s', async (_name, session) => {
    stubServer({ session })
    openLoginPage()

    await sessionAnswered()

    expect(
      document.querySelector('[aria-live="polite"]'),
    ).toBeEmptyDOMElement()
    expect(logInButton()).toBeEnabled()
  })

  it('replaces the time-out message when a login is refused', async () => {
    stubServer({
      session: expired,
      login: answer(401, { error: 'wrong_credentials' }),
    })
    openLoginPage()
    await screen.findByText(TIMED_OUT)

    await logIn()

    expect(
      await screen.findByText('Wrong username, email or password.'),
    ).toBeInTheDocument()
    expect(screen.queryByText(TIMED_OUT)).not.toBeInTheDocument()
  })

  it('lets a person log in again after the time-out', async () => {
    stubServer({ session: expired, login: answer(200, USER) })
    openLoginPage()
    await screen.findByText(TIMED_OUT)

    await logIn()

    expect(
      await screen.findByRole('heading', { name: 'Home' }),
    ).toBeInTheDocument()
  })
})
