import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Link, MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'

const FAILED = 'Something went wrong. Please try again later.'
const NOT_FOUND = 'We could not find this page.'
const TIMED_OUT = 'Time out. Please log in again.'
const EMPTY = 'No applications yet.'

const TRACKER = { id: 7, name: 'Job hunt', type: 'APPLICATION', role: 'OWNER' }
const APPLICATIONS = [
  {
    id: 12,
    company: 'Bluepeak',
    position: 'Frontend developer',
    jobType: 'WORKING_STUDENT',
    status: 'INTERVIEW',
    progress: 50,
  },
  {
    id: 11,
    company: 'Acme',
    position: 'Tester',
    jobType: 'PART_TIME',
    status: 'WISHLIST',
    progress: 0,
  },
]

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
const notFound = answer(404, { error: 'not_found' })

const SESSION = '/api/auth/session'
const TRACKER_URL = '/api/trackers/7'
const LIST_URL = '/api/trackers/7/applications'

/** Everything works, except for the answers that a test replaces. */
function stubServer(changes: Record<string, Answer> = {}) {
  const answers: Record<string, Answer> = {
    [SESSION]: answer(200, { username: 'anna_k', role: 'USER' }),
    [TRACKER_URL]: answer(200, TRACKER),
    [LIST_URL]: answer(200, { applications: APPLICATIONS }),
    ...changes,
  }
  const fetchStub = vi.fn<typeof fetch>(async (url, init) => {
    const found = answers[String(url)]
    if (init?.method !== 'GET' || !found) {
      throw new Error(`Unexpected request: ${init?.method} ${url}`)
    }
    return found()
  })
  vi.stubGlobal('fetch', fetchStub)
  return fetchStub
}

function openApp(path = '/trackers/7') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <Link to="/trackers/8">Test link to tracker 8</Link>
    </MemoryRouter>,
  )
}

const findHeading = (name: string) => screen.findByRole('heading', { name })

describe('the list', () => {
  it('shows the name of the tracker and all fields with their names', async () => {
    stubServer()
    openApp()

    expect(await findHeading('Job hunt')).toBeInTheDocument()
    const items = screen.getAllByRole('listitem')
    expect(items).toHaveLength(2)

    const first = within(items[0])
    expect(first.getByText('Bluepeak')).toBeInTheDocument()
    expect(first.getByText('Frontend developer')).toBeInTheDocument()
    expect(first.getByText('Working student')).toBeInTheDocument()
    expect(first.getByText('Interview')).toBeInTheDocument()
    expect(first.getByText('50 %')).toBeInTheDocument()
    expect(
      first.getByRole('progressbar', { name: 'Progress' }),
    ).toHaveAttribute('aria-valuenow', '50')

    const second = within(items[1])
    expect(second.getByText('Acme')).toBeInTheDocument()
    expect(second.getByText('Part-time')).toBeInTheDocument()
    expect(second.getByText('Wishlist')).toBeInTheDocument()
    expect(second.getByText('0 %')).toBeInTheDocument()

    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  it('links each application to its details, and back to home', async () => {
    stubServer()
    openApp()

    expect(
      await screen.findByRole('link', { name: 'Bluepeak' }),
    ).toHaveAttribute('href', '/trackers/7/applications/12')
    expect(screen.getByRole('link', { name: 'Acme' })).toHaveAttribute(
      'href',
      '/trackers/7/applications/11',
    )
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute(
      'href',
      '/home',
    )
  })

  it('shows a text when there are no applications', async () => {
    stubServer({ [LIST_URL]: answer(200, { applications: [] }) })
    openApp()

    expect(await screen.findByText(EMPTY)).toBeInTheDocument()
    expect(await findHeading('Job hunt')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })

  it('never shows the old tracker under the address of another one', async () => {
    let send!: (response: Response) => void
    stubServer({
      '/api/trackers/8': () => new Promise((resolve) => (send = resolve)),
      '/api/trackers/8/applications': answer(200, { applications: [] }),
    })
    openApp()
    await findHeading('Job hunt')

    await userEvent.click(
      screen.getByRole('link', { name: 'Test link to tracker 8' }),
    )
    expect(screen.queryByText('Job hunt')).not.toBeInTheDocument()
    expect(screen.queryByText('Bluepeak')).not.toBeInTheDocument()

    await waitFor(() => expect(send).toBeDefined())
    send(Response.json({ ...TRACKER, id: 8, name: 'Second hunt' }))
    expect(await findHeading('Second hunt')).toBeInTheDocument()
    expect(screen.getByText(EMPTY)).toBeInTheDocument()
  })
})

describe('"Add application"', () => {
  it.each(['OWNER', 'EDITOR'])('is there for the role %s', async (role) => {
    stubServer({ [TRACKER_URL]: answer(200, { ...TRACKER, role }) })
    openApp()

    expect(
      await screen.findByRole('link', { name: 'Add application' }),
    ).toHaveAttribute('href', '/trackers/7/applications/new')
  })

  it('is not there for a Viewer, who still sees the list', async () => {
    stubServer({ [TRACKER_URL]: answer(200, { ...TRACKER, role: 'VIEWER' }) })
    openApp()

    expect(await screen.findByText('Bluepeak')).toBeInTheDocument()
    expect(screen.queryByText('Add application')).not.toBeInTheDocument()
  })
})

describe('errors', () => {
  it('shows a text and the way home for "not_found"', async () => {
    stubServer({ [TRACKER_URL]: notFound, [LIST_URL]: notFound })
    openApp()

    const message = await screen.findByText(NOT_FOUND)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute(
      'href',
      '/home',
    )
    expect(screen.queryByText('Add application')).not.toBeInTheDocument()
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  it('shows a text for "no_permission"', async () => {
    stubServer({ [LIST_URL]: answer(403, { error: 'no_permission' }) })
    openApp()

    expect(
      await screen.findByText('You can only look at this tracker.'),
    ).toBeInTheDocument()
  })

  it.each([
    ['the tracker', TRACKER_URL],
    ['the applications', LIST_URL],
  ])('shows the general message if %s cannot be loaded', async (_name, url) => {
    stubServer({ [url]: noConnection })
    openApp()

    expect(await screen.findByText(FAILED)).toBeInTheDocument()
    expect(screen.queryByText('Job hunt')).not.toBeInTheDocument()
    expect(screen.queryByText('Bluepeak')).not.toBeInTheDocument()
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  // The server reports the time-out to only one of the two requests.
  it.each([
    ['the tracker', { [TRACKER_URL]: expired, [LIST_URL]: notLoggedIn }],
    ['the applications', { [TRACKER_URL]: notLoggedIn, [LIST_URL]: expired }],
  ])(
    'opens the login page after a time-out found by %s',
    async (_name, answers) => {
      // Logged in when the page opens, and no longer on the login page.
      let asked = 0
      stubServer({
        ...answers,
        [SESSION]: () =>
          asked++ === 0
            ? answer(200, { username: 'anna_k', role: 'USER' })()
            : notLoggedIn(),
      })
      openApp()

      expect(await findHeading('Log in')).toBeInTheDocument()
      expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
    },
  )
})

describe('only for Users', () => {
  it('leads a person who is not logged in to the login page', async () => {
    const fetchStub = stubServer({ [SESSION]: notLoggedIn })
    openApp()

    expect(await findHeading('Log in')).toBeInTheDocument()
    expect(fetchStub.mock.calls.map(([url]) => url)).not.toContain(TRACKER_URL)
  })

  it('leads an Administrator to the Administrator area', async () => {
    stubServer({
      [SESSION]: answer(200, { username: 'boss', role: 'ADMINISTRATOR' }),
    })
    openApp()

    expect(await findHeading('Administrator area')).toBeInTheDocument()
  })
})
