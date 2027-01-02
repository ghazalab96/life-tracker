import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import type { ApplicationStatus } from './application.ts'
import {
  answer,
  button,
  detail,
  DETAILS_PATH,
  EDIT_PATH,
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
  PUT_DATA,
  REQUIRED,
  stubServer,
  TIMED_OUT,
  TRACKER,
  WISH,
} from './testServer.tsx'

const type = (label: string, value: string) =>
  fireEvent.change(field(label), { target: { value } })
const interview = (number: number) =>
  within(screen.getByRole('group', { name: `Interview ${number}` }))

async function openForm() {
  openApp(EDIT_PATH)
  await findHeading('Edit application')
}

/** The data of `FULL` as the form sends it: without status and history. */
const DATA = {
  company: FULL.company,
  position: FULL.position,
  jobType: FULL.jobType,
  applicationDate: FULL.applicationDate,
  interviewDates: FULL.interviewDates,
  deadline: FULL.deadline,
  link: FULL.link,
  location: FULL.location,
  contactPerson: FULL.contactPerson,
  salary: FULL.salary,
  documents: FULL.documents,
}

describe('the form', () => {
  it('has the saved data and no status', async () => {
    stubServer()
    await openForm()

    expect(field('Company')).toHaveValue('Bluepeak')
    expect(field('Position')).toHaveValue('Frontend developer')
    expect(field('Job type')).toHaveDisplayValue('Working student')
    expect(field('Application date')).toHaveValue('2026-12-01')
    expect(interview(1).getByLabelText('Date')).toHaveValue('2026-12-12')
    expect(interview(1).getByLabelText('Time (optional)')).toHaveValue('')
    expect(interview(2).getByLabelText('Date')).toHaveValue('2026-12-19')
    expect(interview(2).getByLabelText('Time (optional)')).toHaveValue('10:00')
    expect(field('Deadline')).toHaveValue('2026-12-31')
    expect(field('Link')).toHaveValue('https://bluepeak.example/jobs/1')
    expect(field('Location')).toHaveValue('Berlin')
    expect(field('Contact person')).toHaveValue('Ms Berger, hr@bluepeak.example')
    expect(field('Salary')).toHaveValue('about 2,500 € per month')
    expect(field('Documents')).toHaveValue('CV v3, cover letter')
    expect(screen.queryByLabelText('Status')).not.toBeInTheDocument()
  })

  it('keeps saved and new interviews apart', async () => {
    const { sent } = stubServer({ [PUT_DATA]: answer(200, FULL) })
    await openForm()

    await userEvent.click(button('Add interview'))
    fireEvent.change(interview(3).getByLabelText('Date'), {
      target: { value: '2027-01-08' },
    })
    await userEvent.click(interview(1).getByRole('button', { name: 'Remove' }))
    await userEvent.click(button('Save'))

    await findHeading('Bluepeak')
    expect(sent()[0].body).toMatchObject({
      interviewDates: [
        { date: '2026-12-19', time: '10:00' },
        { date: '2027-01-08', time: null },
      ],
    })
  })
})

describe('saving', () => {
  it('sends all data without the status and opens the new details', async () => {
    const saved = { ...FULL, location: 'Hamburg', salary: null }
    const server = stubServer({
      [PUT_DATA]: async () => {
        server.change(GET_APPLICATION, answer(200, saved))
        return answer(200, saved)()
      },
    })
    await openForm()
    type('Location', 'Hamburg')
    type('Salary', '')

    await userEvent.click(button('Save'))

    await findHeading('Bluepeak')
    expect(detail('Location')).toHaveTextContent('Hamburg')
    expect(detail('Salary')).toBeUndefined()
    expect(detail('Status')).toHaveTextContent('Interview')
    expect(historyEntries()).toHaveLength(2)
    expect(server.sent()).toEqual([
      { request: PUT_DATA, body: { ...DATA, location: 'Hamburg', salary: null } },
    ])
  })

  it('disables the buttons while the request runs', async () => {
    const late = lateAnswer()
    const { sent } = stubServer({ [PUT_DATA]: late.answer })
    await openForm()

    await userEvent.click(button('Save'))

    expect(button('Save')).toBeDisabled()
    expect(button('Cancel')).toBeDisabled()
    expect(sent()).toHaveLength(1)
    late.send(200, FULL)
    expect(await findHeading('Bluepeak')).toBeInTheDocument()
  })

  it('"Cancel" opens the details and sends nothing', async () => {
    const { sent } = stubServer()
    await openForm()
    type('Location', 'Hamburg')

    await userEvent.click(button('Cancel'))

    await findHeading('Bluepeak')
    expect(detail('Location')).toHaveTextContent('Berlin')
    expect(sent()).toEqual([])
  })
})

describe('the application date', () => {
  it.each<ApplicationStatus>(['APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED'])(
    'is required with the status %s',
    async (status) => {
      const { sent } = stubServer({
        [GET_APPLICATION]: answer(200, { ...FULL, status }),
      })
      await openForm()
      type('Application date', '')

      await userEvent.click(button('Save'))

      expect(field('Application date')).toHaveAccessibleDescription(REQUIRED)
      expect(field('Application date')).toHaveFocus()
      expect(sent()).toEqual([])
    },
  )

  it.each<ApplicationStatus>(['WISHLIST', 'REJECTED', 'WITHDRAWN'])(
    'is optional with the status %s',
    async (status) => {
      const wish = { ...WISH, status }
      const { sent } = stubServer({
        [GET_APPLICATION]: answer(200, wish),
        [PUT_DATA]: answer(200, wish),
      })
      await openForm()
      expect(field('Application date (optional)')).toHaveValue('')
      type('Location', 'Hamburg')

      await userEvent.click(button('Save'))

      await findHeading('Bluepeak')
      expect(sent()[0].body).toMatchObject({
        applicationDate: null,
        location: 'Hamburg',
      })
    },
  )
})

describe('a refused save', () => {
  it('needs a company', async () => {
    const { sent } = stubServer()
    await openForm()
    type('Company', '')

    await userEvent.click(button('Save'))

    expect(field('Company')).toHaveAccessibleDescription(REQUIRED)
    expect(sent()).toEqual([])
  })

  it('shows an error of the server at its field', async () => {
    const text = 'Enter a link that starts with http:// or https://.'
    stubServer({ [PUT_DATA]: answer(400, { errors: { link: [text] } }) })
    await openForm()
    type('Link', 'bluepeak.example')

    await userEvent.click(button('Save'))

    await waitFor(() => expect(field('Link')).toHaveFocus())
    expect(field('Link')).toHaveAccessibleDescription(text)
    expect(field('Link')).toHaveValue('bluepeak.example')
  })

  it('shows "not_found" after somebody deleted the application', async () => {
    stubServer({ [PUT_DATA]: notFound })
    await openForm()

    await userEvent.click(button('Save'))

    expect(await screen.findByText(NOT_FOUND)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Back to home' })).toBeVisible()
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument()
  })

  it.each([
    ['a network error', noConnection, FAILED],
    ['"no_permission"', noPermission, ONLY_LOOK],
  ])('keeps the entered data after %s', async (_name, refusal, text) => {
    stubServer({ [PUT_DATA]: refusal })
    await openForm()
    type('Location', 'Hamburg')

    await userEvent.click(button('Save'))

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(field('Location')).toHaveValue('Hamburg')
    expect(button('Save')).toBeEnabled()
  })

  it('opens the login page after a time-out', async () => {
    stubServer({ [PUT_DATA]: expired })
    await openForm()

    await userEvent.click(button('Save'))

    expect(await findHeading('Log in')).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })
})

describe('opening the page', () => {
  it('shows a Viewer a text and no form', async () => {
    stubServer({ [GET_TRACKER]: answer(200, { ...TRACKER, role: 'VIEWER' }) })
    openApp(EDIT_PATH)

    expect(await screen.findByText(ONLY_LOOK)).toBeInTheDocument()
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: 'Back to the list' }),
    ).toHaveAttribute('href', '/trackers/7')
  })

  it.each([
    ['"not_found"', notFound, NOT_FOUND],
    ['a network error', noConnection, FAILED],
  ])('shows a text and no form for %s', async (_name, refusal, text) => {
    stubServer({ [GET_APPLICATION]: refusal })
    openApp(EDIT_PATH)

    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByLabelText('Company')).not.toBeInTheDocument()
  })

  it('opens the login page after a time-out', async () => {
    stubServer({ [GET_APPLICATION]: expired })
    openApp(EDIT_PATH)

    expect(await findHeading('Log in')).toBeInTheDocument()
    expect(screen.getByText(TIMED_OUT)).toBeInTheDocument()
  })
})

it('leaves the details only once in the browser history', async () => {
  stubServer()
  const { goBack } = openApp('/trackers/7', DETAILS_PATH)
  await findHeading('Bluepeak')
  await userEvent.click(screen.getByRole('link', { name: 'Edit' }))
  await findHeading('Edit application')
  await userEvent.click(button('Cancel'))
  await findHeading('Bluepeak')

  await goBack()

  expect(await findHeading('Job hunt')).toBeInTheDocument()
})
