import { act, render, screen } from '@testing-library/react'
import { createMemoryRouter, RouterProvider } from 'react-router'
import { vi } from 'vitest'
import App from '../App.tsx'
import type { Application } from './application.ts'

// The made-up server and the helpers that the tests of the details page, its
// parts and the page to edit an application share.

export const FAILED = 'Something went wrong. Please try again later.'
export const ONLY_LOOK = 'You can only look at this tracker.'
export const NOT_FOUND = 'We could not find this page.'
export const TIMED_OUT = 'Time out. Please log in again.'
export const REQUIRED = 'This field is required.'

export const DETAILS_PATH = '/trackers/7/applications/12'
export const EDIT_PATH = `${DETAILS_PATH}/edit`

export const SESSION = 'GET /api/auth/session'
export const GET_TRACKER = 'GET /api/trackers/7'
export const GET_LIST = 'GET /api/trackers/7/applications'
export const GET_APPLICATION = `GET /api${DETAILS_PATH}`
export const PUT_DATA = `PUT /api${DETAILS_PATH}`
export const PUT_STATUS = `PUT /api${DETAILS_PATH}/status`
export const DELETE = `DELETE /api${DETAILS_PATH}`

export const TRACKER = {
  id: 7,
  name: 'Job hunt',
  type: 'APPLICATION',
  role: 'EDITOR',
}

/** An application with every field. */
export const FULL: Application = {
  id: 12,
  company: 'Bluepeak',
  position: 'Frontend developer',
  jobType: 'WORKING_STUDENT',
  status: 'INTERVIEW',
  progress: 50,
  applicationDate: '2026-12-01',
  interviewDates: [
    { date: '2026-12-12', time: null },
    { date: '2026-12-19', time: '10:00' },
  ],
  deadline: '2026-12-31',
  link: 'https://bluepeak.example/jobs/1',
  location: 'Berlin',
  contactPerson: 'Ms Berger, hr@bluepeak.example',
  salary: 'about 2,500 € per month',
  documents: 'CV v3, cover letter',
  statusHistory: [
    { status: 'INTERVIEW', changedAt: '2026-12-05T12:00:00.000Z' },
    { status: 'APPLIED', changedAt: '2026-12-01T12:00:00.000Z' },
  ],
}

/** A wish with only the required fields, so without an application date. */
export const WISH: Application = {
  id: 12,
  company: 'Bluepeak',
  position: 'Tester',
  jobType: 'OTHER',
  status: 'WISHLIST',
  progress: 0,
  applicationDate: null,
  interviewDates: [],
  deadline: null,
  link: null,
  location: null,
  contactPerson: null,
  salary: null,
  documents: null,
  statusHistory: [
    { status: 'WISHLIST', changedAt: '2026-12-01T12:00:00.000Z' },
  ],
}

export type Answer = () => Promise<Response>

export const answer =
  (status: number, body: unknown): Answer =>
  async () =>
    Response.json(body, { status })
export const noConnection: Answer = async () => {
  throw new TypeError('Failed to fetch')
}
export const notFound = answer(404, { error: 'not_found' })
export const noPermission = answer(403, { error: 'no_permission' })
export const expired = answer(401, { error: 'session_expired' })
export const notLoggedIn = answer(401, { error: 'not_logged_in' })

/** An answer that arrives only when the test sends it. */
export function lateAnswer() {
  let resolve!: (response: Response) => void
  const response = new Promise<Response>((done) => (resolve = done))
  return {
    answer: (() => response) as Answer,
    send: (status: number, body: unknown) =>
      resolve(Response.json(body, { status })),
  }
}

/**
 * Everything works, except for the answers that a test replaces. After the
 * first 401 the login is gone, as on the real server: from then on the session
 * request gets `not_logged_in`.
 */
export function stubServer(changes: Record<string, Answer> = {}) {
  const answers: Record<string, Answer> = {
    [SESSION]: answer(200, { username: 'anna_k', role: 'USER' }),
    [GET_TRACKER]: answer(200, TRACKER),
    [GET_LIST]: answer(200, { applications: [] }),
    [GET_APPLICATION]: answer(200, FULL),
    ...changes,
  }
  let loggedIn = true
  const fetchStub = vi.fn<typeof fetch>(async (url, init) => {
    const request = `${init?.method} ${url}`
    const found =
      request === SESSION && !loggedIn ? notLoggedIn : answers[request]
    if (!found) {
      throw new Error(`Unexpected request: ${request}`)
    }
    const response = await found()
    if (response.status === 401) {
      loggedIn = false
    }
    return response
  })
  vi.stubGlobal('fetch', fetchStub)

  return {
    /** Replaces one answer while the test runs. */
    change(request: string, newAnswer: Answer) {
      answers[request] = newAnswer
    },
    /** Every request that tries to change something, with its body. */
    sent: () =>
      fetchStub.mock.calls
        .filter(([, init]) => init?.method !== 'GET')
        .map(([url, init]) => ({
          request: `${init?.method} ${url}`,
          body: init?.body && (JSON.parse(init.body as string) as unknown),
        })),
  }
}

/**
 * Opens the app. The last path is shown, the others are in the history. Returns
 * the back button of the browser.
 */
export function openApp(...paths: string[]) {
  const router = createMemoryRouter([{ path: '*', element: <App /> }], {
    initialEntries: paths,
  })
  render(<RouterProvider router={router} />)
  return { goBack: () => act(() => router.navigate(-1)) }
}

export const field = (label: string) => screen.getByLabelText(label)
export const button = (name: string) => screen.getByRole('button', { name })
export const findHeading = (name: string) =>
  screen.findByRole('heading', { name })

/** The shown value of a field on the details page; `undefined` if left out. */
export function detail(name: string): HTMLElement | undefined {
  return screen
    .getAllByRole('term')
    .find((term) => term.textContent === name)
    ?.nextElementSibling as HTMLElement | undefined
}

/** The entries of the status history, as texts. */
export const historyEntries = () =>
  [...screen.getByRole('list', { name: 'Status history' }).children].map(
    (entry) => [...entry.children].map((part) => part.textContent),
  )
