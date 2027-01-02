import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  answer,
  detail,
  DETAILS_PATH,
  EDIT_PATH,
  expired,
  FAILED,
  findHeading,
  FULL,
  GET_APPLICATION,
  GET_TRACKER,
  historyEntries,
  lateAnswer,
  noConnection,
  NOT_FOUND,
  notFound,
  notLoggedIn,
  openApp,
  SESSION,
  stubServer,
  TIMED_OUT,
  TRACKER,
  WISH,
} from './testServer.tsx'

afterEach(() => {
  vi.unstubAllEnvs()
})

async function openDetails() {
  openApp(DETAILS_PATH)
  await findHeading('Bluepeak')
}

describe('the data', () => {
  it('shows every field with its name', async () => {
    stubServer()
    await openDetails()

    expect(screen.getByText('Frontend developer')).toBeInTheDocument()
    expect(detail('Job type')).toHaveTextContent(/^Working student$/)
    expect(detail('Status')).toHaveTextContent(/^Interview$/)
    expect(detail('Application date')).toHaveTextContent(/^1 December 2026$/)
    expect(
      [...detail('Interviews')!.querySelectorAll('li')].map(
        (item) => item.textContent,
      ),
    ).toEqual(['12 December 2026', '19 December 2026, 10:00'])
    expect(detail('Deadline')).toHaveTextContent(/^31 December 2026$/)
    expect(detail('Link')).toHaveTextContent('https://bluepeak.example/jobs/1')
    expect(detail('Location')).toHaveTextContent('Berlin')
    expect(detail('Contact person')).toHaveTextContent(
      'Ms Berger, hr@bluepeak.example',
    )
    expect(detail('Salary')).toHaveTextContent('about 2,500 € per month')
    expect(detail('Documents')).toHaveTextContent('CV v3, cover letter')
    expect(
      screen.getByRole('progressbar', { name: 'Progress' }),
    ).toHaveAttribute('aria-valuenow', '50')
    expect(screen.getByText('50 %')).toBeInTheDocument()
  })

  it('leaves out empty optional fields', async () => {
    stubServer({ [GET_APPLICATION]: answer(200, WISH) })
    await openDetails()

    expect(
      screen.getAllByRole('term').map((term) => term.textContent),
    ).toEqual(['Job type', 'Status'])
    expect(screen.getByText('0 %')).toBeInTheDocument()
  })

  it('opens the link in a new tab without telling where it came from', async () => {
    stubServer()
    await openDetails()

    const link = screen.getByRole('link', { name: FULL.link! })
    expect(link).toHaveAttribute('href', FULL.link)
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('shows the history in the order of the answer', async () => {
    stubServer({
      [GET_APPLICATION]: answer(200, {
        ...FULL,
        statusHistory: [
          { status: 'INTERVIEW', changedAt: '2026-12-05T12:00:00.000Z' },
          { status: 'REJECTED', changedAt: '2026-12-04T12:00:00.000Z' },
          { status: 'INTERVIEW', changedAt: '2026-12-04T11:00:00.000Z' },
          { status: 'WISHLIST', changedAt: '2026-11-30T12:00:00.000Z' },
        ],
      }),
    })
    await openDetails()

    expect(historyEntries()).toEqual([
      ['Interview', '5 December 2026'],
      ['Rejected', '4 December 2026'],
      ['Interview', '4 December 2026'],
      ['Wishlist', '30 November 2026'],
    ])
  })

  it.each([
    ['west', 'Pacific/Pago_Pago', 660],
    ['east', 'Pacific/Kiritimati', -840],
  ])('shows the same days %s of UTC', async (_name, zone, offset) => {
    vi.stubEnv('TZ', zone)
    expect(new Date().getTimezoneOffset()).toBe(offset)
    stubServer()
    await openDetails()

    expect(detail('Application date')).toHaveTextContent(/^1 December 2026$/)
    expect(detail('Interviews')).toHaveTextContent('19 December 2026, 10:00')
    expect(detail('Deadline')).toHaveTextContent(/^31 December 2026$/)
  })
})

describe('the ways to other pages', () => {
  it.each(['OWNER', 'EDITOR'])('has "Edit" for the role %s', async (role) => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role }) })
    await openDetails()

    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      EDIT_PATH,
    )
  })

  it('shows a Viewer all data without "Edit"', async () => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role: 'VIEWER' }) })
    await openDetails()

    expect(detail('Salary')).toHaveTextContent('about 2,500 € per month')
    expect(historyEntries()).toHaveLength(2)
    expect(screen.queryByText('Edit')).not.toBeInTheDocument()
  })

  it('leads back to the list', async () => {
    stubServer()
    await openDetails()

    await userEvent.click(screen.getByRole('link', { name: 'Back to the list' }))

    expect(await findHeading('Job hunt')).toBeInTheDocument()
  })
})

describe('errors', () => {
  it.each([
    ['the application', { [GET_APPLICATION]: notFound }],
    ['the tracker', { [GET_TRACKER]: notFound, [GET_APPLICATION]: notFound }],
  ])('shows a text and the way home if %s is not found', async (_name, answers) => {
    stubServer(answers)
    openApp(DETAILS_PATH)

    const message = await screen.findByText(NOT_FOUND)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toHaveAttribute(
      'href',
      '/home',
    )
    expect(screen.queryByText('Edit')).not.toBeInTheDocument()
  })

  it.each([GET_TRACKER, GET_APPLICATION])(
    'shows the general message if "%s" has no connection',
    async (request) => {
      stubServer({ [request]: noConnection })
      openApp(DETAILS_PATH)

      expect(await screen.findByText(FAILED)).toBeInTheDocument()
      expect(screen.queryByText('Bluepeak')).not.toBeInTheDocument()
    },
  )

  // The server reports the time-out to only one of the two requests.
  it.each([
    ['the tracker', { [GET_TRACKER]: expired, [GET_APPLICATION]: notLoggedIn }],
    [
      'the application',
      { [GET_TRACKER]: notLoggedIn, [GET_APPLICATION]: expired },
    ],
  ])(
    'opens the login page after a time-out found by %s',
    async (_name, answers) => {
      stubServer(answers)
      openApp(DETAILS_PATH)

      expect(await findHeading('Log in')).toBeInTheDocument()
      expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
    },
  )

  it('leads a person who is not logged in to the login page', async () => {
    stubServer({ [SESSION]: notLoggedIn })
    openApp(DETAILS_PATH)

    expect(await findHeading('Log in')).toBeInTheDocument()
  })
})

it('never shows the old application under the address of another one', async () => {
  const late = lateAnswer()
  stubServer({ 'GET /api/trackers/7/applications/13': late.answer })
  // The page stays mounted when only the id in the address changes.
  const { goBack } = openApp('/trackers/7/applications/13', DETAILS_PATH)
  await findHeading('Bluepeak')

  await goBack()
  expect(screen.queryByText('Bluepeak')).not.toBeInTheDocument()

  late.send(200, { ...FULL, id: 13, company: 'Acme' })
  expect(await findHeading('Acme')).toBeInTheDocument()
})
