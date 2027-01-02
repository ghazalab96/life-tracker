import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import ResetPasswordPage from './ResetPasswordPage.tsx'

const CHECKING = 'Checking your link…'
const REFUSED = 'This link has expired or was already used.'
const FAILED = 'Something went wrong. Please try again later.'
const REQUIRED = 'This field is required.'
const RULE = 'Password must have at least 8 characters, a letter and a digit.'
const DIFFERENT = 'Passwords do not match.'

function LoginStub() {
  const navigate = useNavigate()
  return (
    <>
      <h1>Log in</h1>
      <button onClick={() => navigate(-1)}>Back</button>
    </>
  )
}

// The page has its own small `<Routes>` here (design D7). The route in `App` is
// tested in `App.test.tsx`. In Strict Mode, like main.tsx, because it runs
// every effect twice.
function openPage(path = '/reset-password?token=abc-123_X') {
  render(
    <StrictMode>
      <MemoryRouter initialEntries={['/before', path]} initialIndex={1}>
        <Routes>
          <Route path="/before" element={<h1>Page before</h1>} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/forgot-password" element={<h1>Forgot password</h1>} />
          <Route path="/login" element={<LoginStub />} />
        </Routes>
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

async function noConnection(): Promise<Response> {
  throw new TypeError('Failed to fetch')
}

const serverError = async () =>
  Response.json({ statusCode: 500 }, { status: 500 })

const passwordField = () => screen.getByLabelText('New password')
const confirmationField = () => screen.getByLabelText('Confirm new password')
const saveButton = () => screen.getByRole('button', { name: 'Save password' })
const newLink = () => screen.queryByRole('link', { name: 'Send a new link' })

function expectNoForm() {
  expect(screen.queryByLabelText('New password')).not.toBeInTheDocument()
  expect(
    screen.queryByLabelText('Confirm new password'),
  ).not.toBeInTheDocument()
  expect(
    screen.queryByRole('button', { name: 'Save password' }),
  ).not.toBeInTheDocument()
}

/** Opens the page with a valid link and waits for the form. */
async function openForm() {
  stubAnswer(200, { valid: true })
  openPage()
  await screen.findByLabelText('New password')
}

async function save(password = 'newsecret1', confirmation = password) {
  await userEvent.type(passwordField(), password)
  await userEvent.type(confirmationField(), confirmation)
  await userEvent.click(saveButton())
}

describe('check of the link', () => {
  it('sends the token exactly once and shows the form', async () => {
    const fetchStub = stubAnswer(200, { valid: true })
    openPage()

    expect(await screen.findByLabelText('New password')).toHaveAttribute(
      'type',
      'password',
    )
    expect(confirmationField()).toHaveAttribute('type', 'password')
    expect(saveButton()).toBeEnabled()
    expect(
      screen.getByRole('heading', { name: 'Set a new password' }),
    ).toBeInTheDocument()
    expect(newLink()).not.toBeInTheDocument()

    expect(fetchStub).toHaveBeenCalledOnce()
    const [url, request] = fetchStub.mock.calls[0]
    expect(url).toBe('/api/auth/check-reset-link')
    expect(request?.method).toBe('POST')
    expect(JSON.parse(request?.body as string)).toEqual({ token: 'abc-123_X' })
  })

  it('shows no form while it runs, then the result in the same live region', async () => {
    let answer!: (response: Response) => void
    stubFetch(() => new Promise((resolve) => (answer = resolve)))
    openPage()

    const region = screen.getByText(CHECKING).closest('[aria-live="polite"]')
    expect(region).toBeInTheDocument()
    expectNoForm()
    expect(newLink()).not.toBeInTheDocument()

    answer(Response.json({ error: 'invalid_token' }, { status: 400 }))

    expect(region).toContainElement(await screen.findByText(REFUSED))
    expect(screen.queryByText(CHECKING)).not.toBeInTheDocument()
  })

  it('offers a new link when the server refuses the token', async () => {
    stubAnswer(400, { error: 'invalid_token' })
    openPage()
    await screen.findByText(REFUSED)
    expectNoForm()

    await userEvent.click(newLink()!)

    expect(
      screen.getByRole('heading', { name: 'Forgot password' }),
    ).toBeInTheDocument()
  })

  it.each(['/reset-password', '/reset-password?token='])(
    'refuses %s without a request',
    (path) => {
      const fetchStub = stubAnswer(200, { valid: true })
      openPage(path)

      expect(screen.getByText(REFUSED)).toBeInTheDocument()
      expect(newLink()).toHaveAttribute('href', '/forgot-password')
      expectNoForm()
      expect(fetchStub).not.toHaveBeenCalled()
    },
  )

  it.each([
    ['no connection', noConnection],
    ['a server error', serverError],
  ])('shows the general message and no form after %s', async (_name, answer) => {
    stubFetch(answer)
    openPage()

    expect(await screen.findByText(FAILED)).toBeInTheDocument()
    expectNoForm()
    expect(screen.queryByText(REFUSED)).not.toBeInTheDocument()
    expect(newLink()).not.toBeInTheDocument()
  })
})

describe('form for the new password', () => {
  it('marks both empty fields and sends nothing', async () => {
    await openForm()
    const fetchStub = stubAnswer(200, {})

    await userEvent.click(saveButton())

    expect(passwordField()).toHaveAccessibleDescription(REQUIRED)
    expect(confirmationField()).toHaveAccessibleDescription(REQUIRED)
    expect(passwordField()).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('marks only the field that is empty', async () => {
    await openForm()
    const fetchStub = stubAnswer(200, {})
    await userEvent.type(passwordField(), 'newsecret1')

    await userEvent.click(saveButton())

    expect(passwordField()).toBeValid()
    expect(confirmationField()).toHaveAccessibleDescription(REQUIRED)
    expect(confirmationField()).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('sends the token and both passwords exactly as typed', async () => {
    await openForm()
    const fetchStub = stubAnswer(200, {})

    await save(' pä$$ w0rd ', ' Other 1 ')

    expect(fetchStub).toHaveBeenCalledOnce()
    const [url, request] = fetchStub.mock.calls[0]
    expect(url).toBe('/api/auth/reset-password')
    expect(request?.method).toBe('POST')
    expect(JSON.parse(request?.body as string)).toEqual({
      token: 'abc-123_X',
      password: ' pä$$ w0rd ',
      passwordConfirmation: ' Other 1 ',
    })
  })

  it('blocks a second submit while the request runs', async () => {
    await openForm()
    let answer!: (response: Response) => void
    const fetchStub = stubFetch(
      () => new Promise((resolve) => (answer = resolve)),
    )

    await save()
    expect(saveButton()).toBeDisabled()
    await userEvent.type(passwordField(), '{Enter}')
    expect(fetchStub).toHaveBeenCalledOnce()

    answer(Response.json({ errors: { password: [RULE] } }, { status: 400 }))
    await waitFor(() => expect(saveButton()).toBeEnabled())
  })

  it('shows the errors next to their fields and empties both fields', async () => {
    await openForm()
    stubAnswer(400, {
      errors: { password: [RULE], passwordConfirmation: [DIFFERENT] },
    })

    await save('abc1234', 'abc1235')

    await waitFor(() => expect(passwordField()).toBeInvalid())
    expect(passwordField()).toHaveAccessibleDescription(RULE)
    expect(confirmationField()).toHaveAccessibleDescription(DIFFERENT)
    expect(passwordField()).toHaveValue('')
    expect(confirmationField()).toHaveValue('')
    expect(passwordField()).toHaveFocus()
  })

  it('moves the focus to the second field when only that one is wrong', async () => {
    await openForm()
    stubAnswer(400, { errors: { passwordConfirmation: [DIFFERENT] } })

    await save('secret123', 'secret124')

    await waitFor(() => expect(confirmationField()).toHaveFocus())
    expect(confirmationField()).toHaveAccessibleDescription(DIFFERENT)
    expect(passwordField()).not.toHaveAccessibleDescription()
    expect(passwordField()).toHaveValue('')
    expect(confirmationField()).toHaveValue('')
  })

  it('accepts a second try after a refused password', async () => {
    await openForm()
    stubAnswer(400, { errors: { password: [RULE] } })
    await save('abc1234')
    await waitFor(() => expect(passwordField()).toBeInvalid())

    stubAnswer(200, {})
    await save()

    expect(
      await screen.findByRole('heading', { name: 'Log in' }),
    ).toBeInTheDocument()
  })
})

describe('other answers to the new password', () => {
  it('opens the login page, and "back" does not return to the link', async () => {
    await openForm()
    stubAnswer(200, {})

    await save()
    await screen.findByRole('heading', { name: 'Log in' })
    await userEvent.click(screen.getByRole('button', { name: 'Back' }))

    expect(
      await screen.findByRole('heading', { name: 'Page before' }),
    ).toBeInTheDocument()
  })

  it('shows the page for a refused link when the link has expired', async () => {
    await openForm()
    stubAnswer(400, { error: 'invalid_token' })

    await save()

    const message = await screen.findByText(REFUSED)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(newLink()).toHaveAttribute('href', '/forgot-password')
    expectNoForm()
  })

  it.each([
    ['no connection', noConnection],
    ['a server error', serverError],
  ])('keeps the form and shows the general message after %s', async (_name, answer) => {
    await openForm()
    stubFetch(answer)

    await save()

    const message = await screen.findByText(FAILED)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(passwordField()).toHaveValue('newsecret1')
    expect(confirmationField()).toHaveValue('newsecret1')
    expect(saveButton()).toBeEnabled()
  })
})
