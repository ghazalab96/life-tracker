import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const FAILED = 'Something went wrong. Please try again later.'
const ONLY_LOOK = 'You can only look at this tracker.'
const NOT_FOUND = 'We could not find this page.'
const TIMED_OUT = 'Time out. Please log in again.'

const TRACKER = { id: 7, name: 'Job hunt', type: 'APPLICATION', role: 'EDITOR' }

type Answer = () => Promise<Response>

const answer =
  (status: number, body: unknown): Answer =>
  async () =>
    Response.json(body, { status })
const noConnection: Answer = async () => {
  throw new TypeError('Failed to fetch')
}
const expired = answer(401, { error: 'session_expired' })

/** Logged in when the page opens, and no longer on the login page. */
const loggedInOnce = (): Answer => {
  let asked = 0
  return () =>
    asked++ === 0
      ? answer(200, { username: 'anna_k', role: 'USER' })()
      : answer(401, { error: 'not_logged_in' })()
}

const SESSION = 'GET /api/auth/session'
const GET_TRACKER = 'GET /api/trackers/7'
const GET_LIST = 'GET /api/trackers/7/applications'
const POST = 'POST /api/trackers/7/applications'

const SUMMARY = {
  id: 12,
  company: 'Bluepeak',
  position: 'Tester',
  jobType: 'WORKING_STUDENT',
  status: 'APPLIED',
  progress: 25,
}

function stubServer(changes: Record<string, Answer> = {}) {
  const answers: Record<string, Answer> = {
    [SESSION]: answer(200, { username: 'anna_k', role: 'USER' }),
    [GET_TRACKER]: answer(200, TRACKER),
    [GET_LIST]: answer(200, { applications: [SUMMARY] }),
    ...changes,
  }
  const fetchStub = vi.fn<typeof fetch>(async (url, init) => {
    const found = answers[`${init?.method} ${url}`]
    if (!found) {
      throw new Error(`Unexpected request: ${init?.method} ${url}`)
    }
    return found()
  })
  vi.stubGlobal('fetch', fetchStub)
  return {
    /** The bodies of all requests that try to add an application. */
    sent: () =>
      fetchStub.mock.calls
        .filter(([, init]) => init?.method === 'POST')
        .map(([, init]) => JSON.parse(init?.body as string) as unknown),
  }
}

function openPage() {
  render(
    <MemoryRouter initialEntries={['/trackers/7/applications/new']}>
      <App />
    </MemoryRouter>,
  )
}

const field = (label: string) => screen.getByLabelText(label)
const button = (name: string) => screen.getByRole('button', { name })
const findHeading = (name: string) => screen.findByRole('heading', { name })
const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } })

async function openForm() {
  openPage()
  await findHeading('Add application')
}

async function openFilledForm() {
  await openForm()
  type('Company', 'Bluepeak')
  type('Position', 'Tester')
  await userEvent.selectOptions(field('Job type'), 'Working student')
  type('Application date', '2026-12-01')
}

describe('saving', () => {
  it('sends the required data and opens the list', async () => {
    const { sent } = stubServer({ [POST]: answer(201, { id: 12 }) })
    await openFilledForm()

    await userEvent.click(button('Save'))

    expect(await findHeading('Job hunt')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Bluepeak' })).toBeInTheDocument()
    expect(sent()).toEqual([
      {
        company: 'Bluepeak',
        position: 'Tester',
        jobType: 'WORKING_STUDENT',
        status: 'APPLIED',
        applicationDate: '2026-12-01',
        interviewDates: [],
        deadline: null,
        link: null,
        location: null,
        contactPerson: null,
        salary: null,
        documents: null,
      },
    ])
  })

  it('sends all data as it was entered', async () => {
    const { sent } = stubServer({ [POST]: answer(201, { id: 12 }) })
    await openFilledForm()
    await userEvent.selectOptions(field('Status'), 'Interview')
    await userEvent.click(button('Add interview'))
    type('Date', '2026-12-19')
    type('Time (optional)', '10:00')
    type('Deadline', '2026-12-31')
    type('Link', 'https://bluepeak.example/jobs/1')
    type('Location', 'Berlin')
    type('Contact person', 'Ms Berger, hr@bluepeak.example')
    type('Salary', 'about 2,500 € per month')
    type('Documents', 'CV v3, cover letter')

    await userEvent.click(button('Save'))

    await findHeading('Job hunt')
    expect(sent()).toEqual([
      {
        company: 'Bluepeak',
        position: 'Tester',
        jobType: 'WORKING_STUDENT',
        status: 'INTERVIEW',
        applicationDate: '2026-12-01',
        interviewDates: [{ date: '2026-12-19', time: '10:00' }],
        deadline: '2026-12-31',
        link: 'https://bluepeak.example/jobs/1',
        location: 'Berlin',
        contactPerson: 'Ms Berger, hr@bluepeak.example',
        salary: 'about 2,500 € per month',
        documents: 'CV v3, cover letter',
      },
    ])
  })

  it('cannot be started twice', async () => {
    let send!: (response: Response) => void
    const { sent } = stubServer({
      [POST]: () => new Promise((resolve) => (send = resolve)),
    })
    await openFilledForm()

    await userEvent.click(button('Save'))
    expect(button('Save')).toBeDisabled()
    expect(button('Cancel')).toBeDisabled()
    await userEvent.type(field('Company'), '{Enter}')
    expect(sent()).toHaveLength(1)

    send(Response.json({ id: 12 }, { status: 201 }))
    expect(await findHeading('Job hunt')).toBeInTheDocument()
  })

  it('"Cancel" opens the list and sends nothing', async () => {
    const { sent } = stubServer()
    await openFilledForm()

    await userEvent.click(button('Cancel'))

    expect(await findHeading('Job hunt')).toBeInTheDocument()
    expect(sent()).toEqual([])
  })
})

describe('a refused save', () => {
  it('shows each error at its field and focuses the first one', async () => {
    const link = 'Enter a link that starts with http:// or https://.'
    const long = 'Use at most 200 characters.'
    stubServer({
      // Not in the order of the form.
      [POST]: answer(400, { errors: { link: [link], position: [long] } }),
    })
    await openFilledForm()
    type('Link', 'bluepeak.example')

    await userEvent.click(button('Save'))

    await waitFor(() => expect(field('Position')).toHaveFocus())
    expect(field('Position')).toHaveAccessibleDescription(long)
    expect(field('Link')).toHaveAccessibleDescription(link)
    expect(field('Link')).toHaveValue('bluepeak.example')
    expect(field('Company')).toBeValid()
  })

  it.each([
    ['a network error', noConnection, FAILED],
    ['a server error', answer(500, { statusCode: 500 }), FAILED],
    ['"no_permission"', answer(403, { error: 'no_permission' }), ONLY_LOOK],
  ])('keeps all entered data after %s', async (_name, refusal, text) => {
    stubServer({ [POST]: refusal })
    await openFilledForm()
    await userEvent.click(button('Add interview'))
    type('Date', '2026-12-19')
    type('Salary', '2,500 €')

    await userEvent.click(button('Save'))

    const message = await screen.findByText(text)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(field('Company')).toHaveValue('Bluepeak')
    expect(field('Position')).toHaveValue('Tester')
    expect(field('Job type')).toHaveDisplayValue('Working student')
    expect(field('Application date')).toHaveValue('2026-12-01')
    expect(field('Date')).toHaveValue('2026-12-19')
    expect(field('Salary')).toHaveValue('2,500 €')
    expect(button('Save')).toBeEnabled()
  })

  it('shows "not_found" with the way home instead of the form', async () => {
    stubServer({ [POST]: answer(404, { error: 'not_found' }) })
    await openFilledForm()

    await userEvent.click(button('Save'))

    expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute(
      'href',
      '/home',
    )
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument()
  })

  it('opens the login page after a time-out', async () => {
    stubServer({ [SESSION]: loggedInOnce(), [POST]: expired })
    await openFilledForm()

    await userEvent.click(button('Save'))

    expect(await findHeading('Log in')).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })
})

describe('opening the page', () => {
  it('shows a Viewer a text and no form', async () => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role: 'VIEWER' }) })
    openPage()

    expect(await screen.findByText(ONLY_LOOK)).toBeInTheDocument()
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument()
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Back to the list' }),
    ).toHaveAttribute('href', '/trackers/7')
  })

  it.each([
    ['"not_found"', answer(404, { error: 'not_found' }), NOT_FOUND],
    ['a network error', noConnection, FAILED],
  ])('shows a text and no form for %s', async (_name, refusal, text) => {
    stubServer({ [GET_TRACKER]: refusal })
    openPage()

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument()
  })

  it('opens the login page after a time-out', async () => {
    stubServer({ [SESSION]: loggedInOnce(), [GET_TRACKER]: expired })
    openPage()

    expect(await findHeading('Log in')).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })

  it('leads a person who is not logged in to the login page', async () => {
    stubServer({ [SESSION]: answer(401, { error: 'not_logged_in' }) })
    openPage()

    expect(await findHeading('Log in')).toBeInTheDocument()
  })
})
