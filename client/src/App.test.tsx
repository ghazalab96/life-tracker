import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import App from './App.tsx'

// Some pages send a request as soon as they open. The inner pages need an
// answer, so their routes are tested in `session/RequireSession.test.tsx`.
beforeEach(() => {
  vi.stubGlobal('fetch', () => new Promise(() => {}))
})

function openApp(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

function expectHeading(name: string) {
  expect(screen.getByRole('heading', { level: 1, name })).toBeInTheDocument()
}

describe('routes', () => {
  it.each([
    ['/', 'Log in'],
    ['/login', 'Log in'],
    ['/register', 'Sign up'],
    // Without a registration before it, the done page has nothing to show.
    ['/register/done', 'Sign up'],
    ['/verify-email?token=abc', 'Verify your email'],
    ['/verify-email/resend', 'Send a new link'],
    ['/forgot-password', 'Forgot password'],
    ['/reset-password?token=abc', 'Set a new password'],
    ['/no-such-page', 'Page not found'],
    ['/register/no-such-page', 'Page not found'],
  ])('%s shows "%s"', (path, heading) => {
    openApp(path)

    expectHeading(heading)
  })
})

describe('a person who is not logged in', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', async (url: string) =>
      url === '/api/auth/check-reset-link'
        ? Response.json({ valid: true })
        : Response.json({ error: 'not_logged_in' }, { status: 401 }),
    )
  })

  it('sees the form at /forgot-password', async () => {
    openApp('/forgot-password')

    expect(await screen.findByLabelText('Email')).toBeInTheDocument()
    expectHeading('Forgot password')
  })

  it('sees the form at /reset-password', async () => {
    openApp('/reset-password?token=abc')

    expect(await screen.findByLabelText('New password')).toBeInTheDocument()
    expectHeading('Set a new password')
  })

  it('gets from a refused link to the request form', async () => {
    openApp('/reset-password')

    await userEvent.click(screen.getByRole('link', { name: 'Send a new link' }))

    expectHeading('Forgot password')
  })
})

describe('login page', () => {
  it('leads to the request form with "Forgot password"', async () => {
    openApp('/login')

    await userEvent.click(screen.getByRole('link', { name: 'Forgot password' }))

    expectHeading('Forgot password')
    expect(screen.getByLabelText('Email')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Send link' })).toBeEnabled()
  })

  it('leads to the registration route with "Sign up"', async () => {
    openApp('/')

    await userEvent.click(screen.getByRole('link', { name: 'Sign up' }))

    expectHeading('Sign up')
  })

  it('leads to the resend route with "Send a new verification link"', async () => {
    openApp('/login')

    await userEvent.click(
      screen.getByRole('link', { name: 'Send a new verification link' }),
    )

    expectHeading('Send a new link')
  })
})
