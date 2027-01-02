import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Application } from './application.ts'
import {
  answer,
  button,
  detail,
  DETAILS_PATH,
  expired,
  FAILED,
  field,
  findHeading,
  FULL,
  GET_APPLICATION,
  GET_TRACKER,
  historyEntries,
  lateAnswer,
  noConnection,
  noPermission,
  NOT_FOUND,
  notFound,
  ONLY_LOOK,
  openApp,
  PUT_STATUS,
  REQUIRED,
  stubServer,
  TIMED_OUT,
  TRACKER,
  WISH,
} from './testServer.tsx'

const QUESTION = 'When did you apply?'

const choose = (status: string) =>
  userEvent.selectOptions(field('Status'), status)
const save = () => userEvent.click(button('Change status'))
const enterDate = (value: string) =>
  fireEvent.change(field(QUESTION), { target: { value } })

/** `application` after a change to `status`, as the server answers. */
const changed = (
  application: Application,
  change: Pick<Application, 'status' | 'progress'> & Partial<Application>,
): Application => ({
  ...application,
  ...change,
  statusHistory: [
    { status: change.status, changedAt: '2026-12-20T12:00:00.000Z' },
    ...application.statusHistory,
  ],
})

async function openDetails() {
  openApp(DETAILS_PATH)
  await findHeading('Bluepeak')
}

// 23:30 on 19 December where this person is, and already 20 December in UTC.
// Only the clock is replaced: timers still run, so nothing has to wait.
beforeEach(() => {
  vi.stubEnv('TZ', 'Pacific/Pago_Pago')
  vi.useFakeTimers({
    toFake: ['Date'],
    now: new Date('2026-12-20T10:30:00.000Z'),
  })
})

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe('changing the status', () => {
  it('shows the new status, progress and history entry', async () => {
    const { sent } = stubServer({
      [PUT_STATUS]: answer(
        200,
        changed(FULL, { status: 'OFFER', progress: 75 }),
      ),
    })
    await openDetails()
    expect(field('Status')).toHaveDisplayValue('Interview')

    await choose('Offer')
    expect(sent()).toEqual([])
    expect(detail('Status')).toHaveTextContent('Interview')
    await save()

    await waitFor(() => expect(detail('Status')).toHaveTextContent('Offer'))
    expect(screen.getByText('75 %')).toBeInTheDocument()
    expect(historyEntries()).toEqual([
      ['Offer', '20 December 2026'],
      ['Interview', '5 December 2026'],
      ['Applied', '1 December 2026'],
    ])
    expect(field('Status')).toHaveDisplayValue('Offer')
    expect(sent()).toEqual([
      { request: PUT_STATUS, body: { status: 'OFFER', applicationDate: null } },
    ])
  })

  it('disables the button while the request runs', async () => {
    const late = lateAnswer()
    const { sent } = stubServer({ [PUT_STATUS]: late.answer })
    await openDetails()
    await choose('Offer')

    await save()

    expect(button('Change status')).toBeDisabled()
    expect(sent()).toHaveLength(1)
    late.send(200, changed(FULL, { status: 'OFFER', progress: 75 }))
    await waitFor(() => expect(button('Change status')).toBeEnabled())
  })

  it.each(['OWNER', 'EDITOR'])('is there for the role %s', async (role) => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role }) })
    await openDetails()

    expect(button('Change status')).toBeInTheDocument()
  })

  it('is not there for a Viewer', async () => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role: 'VIEWER' }) })
    await openDetails()

    expect(detail('Status')).toHaveTextContent('Interview')
    expect(screen.queryByText('Change status')).not.toBeInTheDocument()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
  })
})

describe('the question for the application date', () => {
  it.each(['Applied', 'Interview', 'Offer', 'Accepted'])(
    'appears for a wish and %s, with the local date of today',
    async (status) => {
      const { sent } = stubServer({ [GET_APPLICATION]: answer(200, WISH) })
      await openDetails()
      expect(screen.queryByLabelText(QUESTION)).not.toBeInTheDocument()

      await choose(status)

      expect(field(QUESTION)).toHaveValue('2026-12-19')
      expect(sent()).toEqual([])
    },
  )

  it.each(['Rejected', 'Withdrawn'])(
    'does not appear for a wish and %s',
    async (status) => {
      const { sent } = stubServer({
        [GET_APPLICATION]: answer(200, WISH),
        [PUT_STATUS]: answer(200, WISH),
      })
      await openDetails()

      await choose(status)
      expect(screen.queryByLabelText(QUESTION)).not.toBeInTheDocument()
      await save()

      await waitFor(() => expect(sent()).toHaveLength(1))
      expect(sent()[0].body).toEqual({
        status: status.toUpperCase(),
        applicationDate: null,
      })
    },
  )

  it.each(['Applied', 'Interview', 'Offer', 'Accepted'])(
    'does not appear for %s if a date is saved',
    async (status) => {
      stubServer({
        [GET_APPLICATION]: answer(200, {
          ...WISH,
          applicationDate: '2026-12-01',
        }),
      })
      await openDetails()

      await choose(status)

      expect(screen.queryByLabelText(QUESTION)).not.toBeInTheDocument()
    },
  )

  it('sends the chosen date and is gone after saving', async () => {
    const { sent } = stubServer({
      [GET_APPLICATION]: answer(200, WISH),
      [PUT_STATUS]: answer(
        200,
        changed(WISH, {
          status: 'APPLIED',
          progress: 25,
          applicationDate: '2026-12-18',
        }),
      ),
    })
    await openDetails()
    await choose('Applied')
    enterDate('2026-12-18')

    await save()

    await waitFor(() =>
      expect(detail('Application date')).toHaveTextContent('18 December 2026'),
    )
    expect(detail('Status')).toHaveTextContent('Applied')
    expect(screen.queryByLabelText(QUESTION)).not.toBeInTheDocument()
    expect(sent()).toEqual([
      {
        request: PUT_STATUS,
        body: { status: 'APPLIED', applicationDate: '2026-12-18' },
      },
    ])
  })

  it('needs a date', async () => {
    const { sent } = stubServer({ [GET_APPLICATION]: answer(200, WISH) })
    await openDetails()
    await choose('Applied')
    enterDate('')

    await save()

    expect(field(QUESTION)).toHaveAccessibleDescription(REQUIRED)
    expect(field(QUESTION)).toHaveFocus()
    expect(sent()).toEqual([])
  })

  it('refuses a date that is only partly filled in', async () => {
    const { sent } = stubServer({ [GET_APPLICATION]: answer(200, WISH) })
    await openDetails()
    await choose('Applied')
    enterDate('')
    // jsdom has no partly filled dates. In a browser the value is then empty.
    Object.defineProperty(field(QUESTION), 'validity', {
      value: { badInput: true },
    })

    await save()

    expect(field(QUESTION)).toHaveAccessibleDescription('Enter a valid date.')
    expect(sent()).toEqual([])
  })

  it('shows an error of the server at the field', async () => {
    const text = 'Enter a valid date.'
    stubServer({
      [GET_APPLICATION]: answer(200, WISH),
      [PUT_STATUS]: answer(400, { errors: { applicationDate: [text] } }),
    })
    await openDetails()
    await choose('Applied')
    enterDate('1899-12-31')

    await save()

    await waitFor(() => expect(field(QUESTION)).toHaveFocus())
    expect(field(QUESTION)).toHaveAccessibleDescription(text)
    expect(field(QUESTION)).toHaveValue('1899-12-31')
  })

  it('appears if somebody else removed the date in the meantime', async () => {
    stubServer({
      [GET_APPLICATION]: answer(200, { ...WISH, applicationDate: '2026-12-01' }),
      [PUT_STATUS]: answer(400, { errors: { applicationDate: [REQUIRED] } }),
    })
    await openDetails()
    await choose('Applied')

    await save()

    expect(await screen.findByLabelText(QUESTION)).toHaveValue('2026-12-19')
    expect(field(QUESTION)).toHaveAccessibleDescription(REQUIRED)
  })
})

describe('a refused change', () => {
  it.each([
    ['a network error', noConnection, FAILED],
    ['"no_permission"', noPermission, ONLY_LOOK],
  ])('keeps the old status after %s', async (_name, refusal, text) => {
    stubServer({ [PUT_STATUS]: refusal })
    await openDetails()
    await choose('Offer')

    await save()

    const message = await screen.findByText(text)
    expect(message.closest('[aria-live="polite"]')).toBeInTheDocument()
    expect(detail('Status')).toHaveTextContent('Interview')
    expect(screen.getByText('50 %')).toBeInTheDocument()
    expect(historyEntries()).toHaveLength(2)
    expect(button('Change status')).toBeEnabled()
  })

  it('shows "not_found" after somebody deleted the application', async () => {
    stubServer({ [PUT_STATUS]: notFound })
    await openDetails()

    await save()

    expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument()
    expect(screen.queryByText('Bluepeak')).not.toBeInTheDocument()
  })

  it('opens the login page after a time-out', async () => {
    stubServer({ [PUT_STATUS]: expired })
    await openDetails()

    await save()

    expect(await findHeading('Log in')).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })
})
