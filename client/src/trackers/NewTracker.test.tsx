import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import NewTracker from './NewTracker.tsx'

const FAILED = 'Something went wrong. Please try again later.'
const CREATED = { id: 4, name: 'Job hunt', type: 'APPLICATION', role: 'OWNER' }

function stubFetch(answer: () => Promise<Response>) {
  const fetchStub = vi.fn<typeof fetch>(answer)
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

function stubAnswer(status: number, body: unknown) {
  return stubFetch(async () => Response.json(body, { status }))
}

function LoginStub() {
  return <p>Login page {JSON.stringify(useLocation().state)}</p>
}

/** Renders the button, selects it and returns the stub of `onCreated`. */
async function openForm() {
  const onCreated = vi.fn()
  render(
    <MemoryRouter initialEntries={['/home']}>
      <Routes>
        <Route path="/home" element={<NewTracker onCreated={onCreated} />} />
        <Route path="/login" element={<LoginStub />} />
      </Routes>
    </MemoryRouter>,
  )
  await userEvent.click(newTrackerButton())
  return onCreated
}

const newTrackerButton = () =>
  screen.getByRole('button', { name: 'New tracker' })
const nameField = () => screen.getByLabelText('Name')
const saveButton = () => screen.getByRole('button', { name: 'Save' })
const cancelButton = () => screen.getByRole('button', { name: 'Cancel' })

async function save(name: string) {
  await userEvent.type(nameField(), name)
  await userEvent.click(saveButton())
}

describe('"New tracker"', () => {
  it('opens the form in place of the button, with the focus on the name', async () => {
    await openForm()

    expect(nameField()).toHaveFocus()
    expect(saveButton()).toBeEnabled()
    expect(cancelButton()).toBeEnabled()
    expect(
      screen.queryByRole('button', { name: 'New tracker' }),
    ).not.toBeInTheDocument()
  })

  it('sends the type and the name, hands over the tracker and closes', async () => {
    const fetchStub = stubAnswer(201, CREATED)
    const onCreated = await openForm()

    await save('Job hunt')

    await waitFor(() => expect(newTrackerButton()).toHaveFocus())
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
    expect(onCreated).toHaveBeenCalledExactlyOnceWith(CREATED)
    expect(fetchStub).toHaveBeenCalledOnce()
    const [url, request] = fetchStub.mock.calls[0]
    expect(url).toBe('/api/trackers')
    expect(request?.method).toBe('POST')
    expect(JSON.parse(request?.body as string)).toEqual({
      type: 'APPLICATION',
      name: 'Job hunt',
    })
  })

  it('sends nothing after "Cancel" and forgets the text', async () => {
    const fetchStub = stubAnswer(201, CREATED)
    const onCreated = await openForm()
    await userEvent.type(nameField(), 'Job hunt')

    await userEvent.click(cancelButton())

    expect(newTrackerButton()).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
    expect(onCreated).not.toHaveBeenCalled()
    await userEvent.click(newTrackerButton())
    expect(nameField()).toHaveValue('')
  })

  it('blocks a second submit while the request runs', async () => {
    let send!: (response: Response) => void
    const fetchStub = stubFetch(() => new Promise((resolve) => (send = resolve)))
    await openForm()

    await save('Job hunt')
    expect(saveButton()).toBeDisabled()
    expect(cancelButton()).toBeDisabled()
    await userEvent.type(nameField(), '{Enter}')
    expect(fetchStub).toHaveBeenCalledOnce()

    send(Response.json(CREATED, { status: 201 }))
    await waitFor(() => expect(newTrackerButton()).toBeEnabled())
  })
})

describe('refused name', () => {
  it.each([
    ['an empty name', '{Enter}'],
    ['only spaces', '   {Enter}'],
  ])('marks the field and sends nothing for %s', async (_name, keys) => {
    const fetchStub = stubAnswer(201, CREATED)
    await openForm()

    await userEvent.type(nameField(), keys)

    expect(nameField()).toBeInvalid()
    expect(nameField()).toHaveAccessibleDescription('This field is required.')
    expect(nameField()).toHaveFocus()
    expect(fetchStub).not.toHaveBeenCalled()
  })

  it('shows a field error of the server next to the field', async () => {
    const name = 'a'.repeat(61)
    stubAnswer(400, { errors: { name: ['Use at most 60 characters.'] } })
    const onCreated = await openForm()

    await save(name)

    await waitFor(() => expect(nameField()).toBeInvalid())
    expect(nameField()).toHaveAccessibleDescription('Use at most 60 characters.')
    expect(nameField()).toHaveFocus()
    expect(nameField()).toHaveValue(name)
    expect(onCreated).not.toHaveBeenCalled()
  })
})

describe('refused request', () => {
  it.each([
    [
      'no connection',
      async () => {
        throw new TypeError('Failed to fetch')
      },
      FAILED,
    ],
    [
      'a server error',
      async () => Response.json({ statusCode: 500 }, { status: 500 }),
      FAILED,
    ],
    [
      'an error of a field that is not in the form',
      async () =>
        Response.json(
          { errors: { type: ['Choose a value from the list.'] } },
          { status: 400 },
        ),
      FAILED,
    ],
    [
      '"no_permission"',
      async () => Response.json({ error: 'no_permission' }, { status: 403 }),
      'You can only look at this tracker.',
    ],
  ])('shows a message and keeps the text for %s', async (_name, answer, text) => {
    stubFetch(answer)
    const onCreated = await openForm()

    await save('Job hunt')

    const message = await screen.findByText(text)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(nameField()).toHaveValue('Job hunt')
    expect(saveButton()).toBeEnabled()
    expect(onCreated).not.toHaveBeenCalled()
  })

  it('opens the login page with the time-out for "session_expired"', async () => {
    stubAnswer(401, { error: 'session_expired' })
    await openForm()

    await save('Job hunt')

    expect(
      await screen.findByText('Login page {"timedOut":true}'),
    ).toBeInTheDocument()
  })
})
