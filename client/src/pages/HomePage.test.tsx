import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { describe, expect, it, vi } from 'vitest'
import App from '../App.tsx'
import type { Tracker } from '../trackers/tracker.ts'

const TIMED_OUT = 'Time out. Please log in again.'
const FAILED = 'Something went wrong. Please try again later.'
const EMPTY = 'You have no trackers yet.'

type Answer = () => Promise<Response>

const answer =
  (status: number, body: unknown): Answer =>
  async () =>
    Response.json(body, { status })
const noConnection: Answer = async () => {
  throw new TypeError('Failed to fetch')
}

const tracker = (id: number, name: string): Tracker => ({
  id,
  name,
  type: 'APPLICATION',
  role: 'OWNER',
})

/** Stubs a server on which the User `anna_k` is logged in. */
function stubServer(list: Answer, create?: Answer) {
  const listStub = vi.fn(list)
  let loggedIn = true
  const send = async (reply: Answer) => {
    const response = await reply()
    loggedIn = response.status !== 401
    return response
  }
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const request = `${init.method} ${url}`
    if (request === 'GET /api/auth/session') {
      return loggedIn
        ? Response.json({ username: 'anna_k', role: 'USER' })
        : Response.json({ error: 'not_logged_in' }, { status: 401 })
    }
    if (request === 'GET /api/trackers') {
      return send(listStub)
    }
    if (request === 'POST /api/trackers' && create) {
      return send(create)
    }
    throw new Error(`Unexpected request: ${request}`)
  })
  return listStub
}

async function openHomePage() {
  render(
    <MemoryRouter initialEntries={['/home']}>
      <App />
    </MemoryRouter>,
  )
  await screen.findByRole('heading', { name: 'Home' })
}

const findTrackerLinks = async () =>
  within(await screen.findByRole('list')).getAllByRole('link')

async function createTracker(name: string) {
  await userEvent.click(screen.getByRole('button', { name: 'New tracker' }))
  await userEvent.type(screen.getByLabelText('Name'), name)
  await userEvent.click(screen.getByRole('button', { name: 'Save' }))
}

describe('list of trackers', () => {
  it('links every tracker, in the order of the answer', async () => {
    const trackers = [tracker(7, 'Job hunt'), tracker(3, 'A'), tracker(9, 'A')]
    stubServer(answer(200, { trackers }))
    await openHomePage()

    const links = await findTrackerLinks()

    expect(links.map((link) => link.textContent)).toEqual(['Job hunt', 'A', 'A'])
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/trackers/7',
      '/trackers/3',
      '/trackers/9',
    ])
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  it('keeps the username and "Log out"', async () => {
    stubServer(answer(200, { trackers: [] }))
    await openHomePage()

    expect(screen.getByText('anna_k')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Log out' })).toBeEnabled()
  })

  it('says that there are no trackers and offers "New tracker"', async () => {
    stubServer(answer(200, { trackers: [] }))
    await openHomePage()

    expect(await screen.findByText(EMPTY)).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'New tracker' })).toBeEnabled()
  })

  it('does not say that there are no trackers while the list loads', async () => {
    stubServer(() => new Promise(() => {}))
    await openHomePage()

    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  it.each([
    ['no connection', noConnection, FAILED],
    ['a server error', answer(500, { statusCode: 500 }), FAILED],
    [
      '"no_permission"',
      answer(403, { error: 'no_permission' }),
      'You can only look at this tracker.',
    ],
  ])('shows a message and not the empty text for %s', async (_name, list, text) => {
    stubServer(list)
    await openHomePage()

    const message = await screen.findByText(text)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  it('opens the login page with the time-out message', async () => {
    stubServer(answer(401, { error: 'session_expired' }))
    render(
      <MemoryRouter initialEntries={['/home']}>
        <App />
      </MemoryRouter>,
    )

    expect(
      await screen.findByRole('heading', { name: 'Log in' }),
    ).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })
})

describe('a new tracker', () => {
  it('is the last one in the list, also with a name that exists', async () => {
    const listStub = stubServer(
      answer(200, { trackers: [tracker(1, 'Job hunt'), tracker(2, 'B')] }),
      answer(201, tracker(3, 'Job hunt')),
    )
    await openHomePage()
    await findTrackerLinks()

    await createTracker('Job hunt')

    await waitFor(async () => expect(await findTrackerLinks()).toHaveLength(3))
    const links = await findTrackerLinks()
    expect(links[2]).toHaveTextContent('Job hunt')
    expect(links[2]).toHaveAttribute('href', '/trackers/3')
    expect(listStub).toHaveBeenCalledOnce()
    expect(screen.queryByLabelText('Name')).not.toBeInTheDocument()
  })

  it('replaces the empty text', async () => {
    stubServer(answer(200, { trackers: [] }), answer(201, tracker(1, 'Job hunt')))
    await openHomePage()
    await screen.findByText(EMPTY)

    await createTracker('Job hunt')

    expect(await findTrackerLinks()).toHaveLength(1)
    expect(screen.queryByText(EMPTY)).not.toBeInTheDocument()
  })

  it('loads the whole list when it could not be loaded before', async () => {
    const listStub = stubServer(noConnection, answer(201, tracker(2, 'New')))
    await openHomePage()
    await screen.findByText(FAILED)
    listStub.mockImplementation(
      answer(200, { trackers: [tracker(1, 'Old'), tracker(2, 'New')] }),
    )

    await createTracker('New')

    const links = await findTrackerLinks()
    expect(links.map((link) => link.textContent)).toEqual(['Old', 'New'])
    expect(screen.queryByText(FAILED)).not.toBeInTheDocument()
  })
})
