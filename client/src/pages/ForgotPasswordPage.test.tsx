import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import ForgotPasswordPage from './ForgotPasswordPage.tsx'

const SENT =
  'If an account uses this email, we sent a link to it. No email? Please try again later.'
const TOO_MANY = 'Too many attempts. Please try again in a minute.'
const FAILED = 'Something went wrong. Please try again later.'

// The page has its own small `<Routes>` here (design D7). The route in `App` is
// tested in `App.test.tsx`.
function openPage() {
  render(
    <MemoryRouter initialEntries={['/forgot-password']}>
      <Routes>
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
      </Routes>
    </MemoryRouter>,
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

const emailField = () => screen.getByLabelText('Email')
const sendButton = () => screen.getByRole('button', { name: 'Send link' })

async function send(email: string) {
  await userEvent.type(emailField(), email)
  await userEvent.click(sendButton())
}

describe('"Forgot password" form', () => {
  it('shows the heading, the help text, the field and the button', () => {
    openPage()

    expect(
      screen.getByRole('heading', { name: 'Forgot password' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(
        'Enter the email address of your account. We will send you a link to set a new password.',
      ),
    ).toBeInTheDocument()
    expect(emailField()).toBeInTheDocument()
    expect(sendButton()).toBeEnabled()
  })

  it('marks an empty field and sends no request', async () => {
    const fetchStub = stubAnswer(202, {})
    openPage()

    await userEvent.click(sendButton())

    expect(emailField()).toBeInvalid()
    expect(emailField()).toHaveAccessibleDescription('This field is required.')
    expect(emailField()).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  // The second one is not an email address: only the server may notice this.
  it.each(['anna@example.com', 'anna.example.com'])(
    'sends "%s" and shows the neutral message',
    async (email) => {
      const fetchStub = stubAnswer(202, {})
      openPage()

      await send(email)

      const message = await screen.findByText(SENT)
      expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
      expect(emailField()).toHaveValue(email)
      expect(fetchStub).toHaveBeenCalledOnce()
      const [url, request] = fetchStub.mock.calls[0]
      expect(url).toBe('/api/auth/password-reset-email')
      expect(request?.method).toBe('POST')
      expect(JSON.parse(request?.body as string)).toEqual({ email })
    },
  )

  it('blocks a second submit while the request runs', async () => {
    let answer!: (response: Response) => void
    const fetchStub = stubFetch(
      () => new Promise((resolve) => (answer = resolve)),
    )
    openPage()

    await send('anna@example.com')
    expect(sendButton()).toBeDisabled()
    await userEvent.type(emailField(), '{Enter}')
    expect(fetchStub).toHaveBeenCalledOnce()

    answer(Response.json({}, { status: 202 }))
    await waitFor(() => expect(sendButton()).toBeEnabled())
  })
})

describe('refused request', () => {
  it.each([
    [
      'too many attempts',
      async () => Response.json({ error: 'too_many_attempts' }, { status: 429 }),
      TOO_MANY,
    ],
    [
      'a server error',
      async () => Response.json({ statusCode: 500 }, { status: 500 }),
      FAILED,
    ],
    [
      'no connection',
      async () => {
        throw new TypeError('Failed to fetch')
      },
      FAILED,
    ],
  ])('shows a message and keeps the email after %s', async (_name, answer, text) => {
    stubFetch(answer)
    openPage()

    await send('anna@example.com')

    const message = await screen.findByText(text)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(emailField()).toHaveValue('anna@example.com')
    expect(sendButton()).toBeEnabled()
  })

  it('shows a field error of the server next to the field', async () => {
    stubAnswer(400, { errors: { email: ['This field is required.'] } })
    openPage()

    await send('anna@example.com')

    await waitFor(() => expect(emailField()).toBeInvalid())
    expect(emailField()).toHaveAccessibleDescription('This field is required.')
    expect(emailField()).toHaveFocus()
  })

  it('replaces the old message when the next try works', async () => {
    stubAnswer(429, { error: 'too_many_attempts' })
    openPage()
    await send('anna@example.com')
    await screen.findByText(TOO_MANY)

    stubAnswer(202, {})
    await userEvent.click(sendButton())

    expect(await screen.findByText(SENT)).toBeInTheDocument()
    expect(screen.queryByText(TOO_MANY)).not.toBeInTheDocument()
  })
})
