import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const SENT = 'If an unverified account uses this email, we sent a new link to it.'

function openPage() {
  render(
    <MemoryRouter initialEntries={['/verify-email/resend']}>
      <App />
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
const sendButton = () => screen.getByRole('button', { name: 'Send a new link' })

async function send(email: string) {
  await userEvent.type(emailField(), email)
  await userEvent.click(sendButton())
}

describe('"Send a new link" form', () => {
  it('marks an empty field and sends no request', async () => {
    const fetchStub = stubAnswer(202, {})
    openPage()

    await userEvent.click(sendButton())

    expect(emailField()).toBeInvalid()
    expect(emailField()).toHaveAccessibleDescription('This field is required.')
    expect(emailField()).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('sends the email and shows the neutral message', async () => {
    const fetchStub = stubAnswer(202, {})
    openPage()

    await send('anna@example.com')

    const message = await screen.findByText(SENT)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(fetchStub).toHaveBeenCalledOnce()
    const [url, request] = fetchStub.mock.calls[0]
    expect(url).toBe('/api/auth/verification-email')
    expect(JSON.parse(request?.body as string)).toEqual({
      email: 'anna@example.com',
    })
  })

  it('says when the email could not be sent, and lets the Visitor retry', async () => {
    stubAnswer(503, { error: 'email_not_sent' })
    openPage()

    await send('anna@example.com')

    const notSent =
      'We could not send the verification email. Please try again later.'
    expect(await screen.findByText(notSent)).toBeInTheDocument()
    expect(emailField()).toHaveValue('anna@example.com')

    stubAnswer(202, {})
    await userEvent.click(sendButton())

    expect(await screen.findByText(SENT)).toBeInTheDocument()
    expect(screen.queryByText(notSent)).not.toBeInTheDocument()
  })

  it('shows a field error of the server next to the field', async () => {
    stubAnswer(400, { errors: { email: ['This field is required.'] } })
    openPage()

    await send('anna@example.com')

    await waitFor(() => expect(emailField()).toBeInvalid())
    expect(emailField()).toHaveAccessibleDescription('This field is required.')
    expect(emailField()).toHaveFocus()
  })

  it('shows the general message when the server fails', async () => {
    stubAnswer(500, { statusCode: 500, message: 'Internal server error' })
    openPage()

    await send('anna@example.com')

    expect(
      await screen.findByText('Something went wrong. Please try again later.'),
    ).toBeInTheDocument()
  })

  it('shows a message and keeps the email after too many attempts', async () => {
    stubAnswer(429, { error: 'too_many_attempts' })
    openPage()

    await send('anna@example.com')

    const message = await screen.findByText(
      'Too many attempts. Please try again in a minute.',
    )
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(emailField()).toHaveValue('anna@example.com')
    expect(sendButton()).toBeEnabled()
  })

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
