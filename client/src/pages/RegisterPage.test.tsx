import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const INPUT = {
  username: 'anna_k',
  email: 'anna@example.com',
  password: 'secret123',
  passwordConfirmation: 'secret123',
}

function openRegisterPage() {
  render(
    <MemoryRouter initialEntries={['/register']}>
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

const field = (label: string) => screen.getByLabelText(label)
const signUpButton = () => screen.getByRole('button', { name: 'Sign up' })

async function fillIn(input = INPUT) {
  await userEvent.type(field('Username'), input.username)
  await userEvent.type(field('Email'), input.email)
  await userEvent.type(field('Password'), input.password)
  await userEvent.type(field('Confirm password'), input.passwordConfirmation)
}

describe('registration form', () => {
  it('has the four labelled fields and hides both passwords', () => {
    openRegisterPage()

    expect(field('Username')).toBeInTheDocument()
    expect(field('Email')).toBeInTheDocument()
    expect(field('Password')).toHaveAttribute('type', 'password')
    expect(field('Confirm password')).toHaveAttribute('type', 'password')
    expect(signUpButton()).toBeEnabled()
  })

  it('marks every empty field and sends no request', async () => {
    const fetchStub = stubAnswer(201, {})
    openRegisterPage()

    await userEvent.click(signUpButton())

    for (const label of ['Username', 'Email', 'Password', 'Confirm password']) {
      expect(field(label)).toHaveAccessibleDescription('This field is required.')
    }
    expect(field('Username')).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('marks only the field that is empty', async () => {
    const fetchStub = stubAnswer(201, {})
    openRegisterPage()
    await fillIn()
    await userEvent.clear(field('Email'))

    await userEvent.click(signUpButton())

    expect(screen.getAllByText('This field is required.')).toHaveLength(1)
    expect(field('Email')).toHaveAccessibleDescription('This field is required.')
    expect(field('Email')).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('sends the input exactly as typed', async () => {
    const fetchStub = stubAnswer(201, {
      username: 'anna_k',
      email: 'anna@example.com',
      emailSent: true,
    })
    openRegisterPage()
    const password = ' pä$$ w0rd '
    await fillIn({ ...INPUT, password, passwordConfirmation: password })

    await userEvent.click(signUpButton())

    expect(fetchStub).toHaveBeenCalledOnce()
    const [url, request] = fetchStub.mock.calls[0]
    expect(url).toBe('/api/auth/register')
    expect(JSON.parse(request?.body as string)).toEqual({
      ...INPUT,
      password,
      passwordConfirmation: password,
    })
  })

  it('shows all errors of the server and empties only the passwords', async () => {
    stubAnswer(400, {
      errors: {
        email: ['Enter a valid email address.'],
        password: [
          'Password must have at least 8 characters, a letter and a digit.',
        ],
        passwordConfirmation: ['Passwords do not match.'],
      },
    })
    openRegisterPage()
    await fillIn({
      username: 'anna_k',
      email: 'anna.example.com',
      password: 'short',
      passwordConfirmation: 'shorter',
    })

    await userEvent.click(signUpButton())

    await waitFor(() => expect(field('Email')).toBeInvalid())
    expect(field('Email')).toHaveAccessibleDescription(
      'Enter a valid email address.',
    )
    expect(field('Password')).toHaveAccessibleDescription(
      'Password must have at least 8 characters, a letter and a digit.',
    )
    expect(field('Confirm password')).toHaveAccessibleDescription(
      'Passwords do not match.',
    )
    expect(field('Username')).not.toHaveAccessibleDescription()
    expect(field('Username')).toHaveValue('anna_k')
    expect(field('Email')).toHaveValue('anna.example.com')
    expect(field('Password')).toHaveValue('')
    expect(field('Confirm password')).toHaveValue('')
    expect(field('Email')).toHaveFocus()
  })

  it('moves focus again when the same field is refused twice', async () => {
    stubAnswer(400, {
      errors: { username: ['This username is already in use.'] },
    })
    openRegisterPage()
    await fillIn()
    await userEvent.click(signUpButton())
    await waitFor(() => expect(field('Username')).toHaveFocus())
    await userEvent.type(field('Password'), INPUT.password)
    await userEvent.type(field('Confirm password'), INPUT.password)

    await userEvent.click(signUpButton())

    await waitFor(() => expect(field('Username')).toHaveFocus())
    expect(field('Username')).toHaveAccessibleDescription(
      'This username is already in use.',
    )
  })

  it('blocks a second submit while the request runs', async () => {
    let answer!: (response: Response) => void
    const fetchStub = stubFetch(
      () => new Promise((resolve) => (answer = resolve)),
    )
    openRegisterPage()
    await fillIn()

    await userEvent.click(signUpButton())
    expect(signUpButton()).toBeDisabled()
    await userEvent.type(field('Username'), '{Enter}')
    expect(fetchStub).toHaveBeenCalledOnce()

    answer(
      Response.json(
        { errors: { email: ['This email is already in use.'] } },
        { status: 400 },
      ),
    )
    await waitFor(() => expect(signUpButton()).toBeEnabled())
  })

  it('shows a page message and keeps the input when the server fails', async () => {
    stubAnswer(500, { statusCode: 500, message: 'Internal server error' })
    openRegisterPage()
    await fillIn()

    await userEvent.click(signUpButton())

    const message = await screen.findByText(
      'Something went wrong. Please try again later.',
    )
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(field('Username')).toHaveValue(INPUT.username)
    expect(field('Password')).toHaveValue(INPUT.password)
    expect(signUpButton()).toBeEnabled()
  })

  it('shows a page message and keeps the form after too many attempts', async () => {
    stubAnswer(429, { error: 'too_many_attempts' })
    openRegisterPage()
    await fillIn()

    await userEvent.click(signUpButton())

    const message = await screen.findByText(
      'Too many attempts. Please try again in a minute.',
    )
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(field('Username')).toHaveValue(INPUT.username)
    expect(field('Email')).toHaveValue(INPUT.email)
    expect(field('Password')).toHaveValue(INPUT.password)
    expect(field('Confirm password')).toHaveValue(INPUT.passwordConfirmation)
    expect(signUpButton()).toBeEnabled()
  })
})

describe('after registering', () => {
  async function register(emailSent: boolean) {
    stubAnswer(201, {
      username: 'anna_k',
      email: 'anna@example.com',
      emailSent,
    })
    openRegisterPage()
    await fillIn({ ...INPUT, email: 'Anna@Example.com' })
    await userEvent.click(signUpButton())
  }

  it('says that the link was sent to the address the server stored', async () => {
    await register(true)

    expect(
      await screen.findByRole('heading', { name: 'Check your email' }),
    ).toBeInTheDocument()
    expect(screen.getByText('anna@example.com')).toBeInTheDocument()
    expect(
      screen.queryByRole('link', { name: 'Send a new link' }),
    ).not.toBeInTheDocument()
  })

  it('offers a new link when the email could not be sent', async () => {
    await register(false)

    expect(
      await screen.findByText(
        'We could not send the verification email. Please try again later.',
      ),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: 'Check your email' }),
    ).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('link', { name: 'Send a new link' }))

    expect(
      screen.getByRole('heading', { name: 'Send a new link' }),
    ).toBeInTheDocument()
  })
})
