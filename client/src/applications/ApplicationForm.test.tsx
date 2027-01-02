import { fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { RequestResult } from '../api/request.ts'
import ApplicationForm, { type NewApplication } from './ApplicationForm.tsx'

const REQUIRED = 'This field is required.'

function openForm(result: RequestResult<unknown> = { data: {} }) {
  const onSave = vi.fn(async (_application: NewApplication) => result)
  const onCancel = vi.fn()
  render(<ApplicationForm onSave={onSave} onCancel={onCancel} />)
  return { onSave, onCancel }
}

const field = (label: string) => screen.getByLabelText(label)
const click = (name: string) =>
  userEvent.click(screen.getByRole('button', { name }))
const setValue = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } })
const choose = (label: string, text: string) =>
  userEvent.selectOptions(field(label), text)
const texts = (label: string) =>
  within(field(label))
    .getAllByRole<HTMLOptionElement>('option')
    .map(({ text }) => text)
const interview = (number: number) =>
  within(screen.getByRole('group', { name: `Interview ${number}` }))

async function fillInRequired() {
  setValue(field('Company'), 'Bluepeak')
  setValue(field('Position'), 'Tester')
  await choose('Job type', 'Working student')
  setValue(field('Application date'), '2026-12-01')
}

describe('the fields', () => {
  it('has all fields, with Applied chosen and no job type', () => {
    openForm()

    for (const label of [
      'Company',
      'Position',
      'Application date',
      'Deadline',
      'Link',
      'Location',
      'Contact person',
      'Salary',
      'Documents',
    ]) {
      expect(field(label)).toHaveValue('')
    }
    expect(field('Job type')).toHaveValue('')
    expect(field('Job type')).toHaveDisplayValue('Please choose')
    expect(field('Status')).toHaveDisplayValue('Applied')
    expect(screen.getByRole('group', { name: 'Interviews' })).toBeVisible()
    expect(field('Documents')).toHaveAccessibleDescription(
      'Write only the names, for example "CV v3, cover letter".',
    )
  })

  it('offers exactly the six job types and the seven statuses', () => {
    openForm()

    expect(texts('Job type')).toEqual([
      'Please choose',
      'Internship',
      'Working student',
      'Part-time',
      'Full-time',
      'Freelance',
      'Other',
    ])
    expect(texts('Status')).toEqual([
      'Wishlist',
      'Applied',
      'Interview',
      'Offer',
      'Accepted',
      'Rejected',
      'Withdrawn',
    ])
  })

  it('has no way to choose a file', () => {
    openForm()

    expect(document.querySelector('input[type="file"]')).toBeNull()
  })
})

describe('required fields', () => {
  it('marks every empty one, focuses the first and sends nothing', async () => {
    const { onSave } = openForm()

    await click('Save')

    for (const label of ['Company', 'Position', 'Job type', 'Application date']) {
      expect(field(label)).toBeInvalid()
      expect(field(label)).toHaveAccessibleDescription(REQUIRED)
    }
    expect(screen.getAllByText(REQUIRED)).toHaveLength(4)
    expect(field('Company')).toHaveFocus()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('does not accept a text with only spaces', async () => {
    const { onSave } = openForm()
    await fillInRequired()
    setValue(field('Position'), '   ')

    await click('Save')

    expect(field('Position')).toHaveAccessibleDescription(REQUIRED)
    expect(screen.getAllByText(REQUIRED)).toHaveLength(1)
    expect(onSave).not.toHaveBeenCalled()
  })

  it('can focus a list', async () => {
    openForm()
    await fillInRequired()
    await choose('Job type', 'Please choose')

    await click('Save')

    expect(field('Job type')).toHaveFocus()
  })

  it('needs no application date for Wishlist', async () => {
    const { onSave } = openForm()
    await fillInRequired()
    setValue(field('Application date'), '')
    await choose('Status', 'Wishlist')
    expect(field('Application date (optional)')).toBeInTheDocument()

    await click('Save')

    expect(onSave).toHaveBeenCalledOnce()
    expect(onSave.mock.calls[0][0]).toMatchObject({
      status: 'WISHLIST',
      applicationDate: null,
    })
  })

  it.each([
    'Applied',
    'Interview',
    'Offer',
    'Accepted',
    'Rejected',
    'Withdrawn',
  ])('needs the application date for %s', async (status) => {
    const { onSave } = openForm()
    await fillInRequired()
    setValue(field('Application date'), '')
    await choose('Status', status)

    await click('Save')

    expect(field('Application date')).toHaveAccessibleDescription(REQUIRED)
    expect(onSave).not.toHaveBeenCalled()
  })
})

describe('interviews', () => {
  it('sends rows with and without a time, but no fully empty row', async () => {
    const { onSave } = openForm()
    await fillInRequired()
    await click('Add interview')
    await click('Add interview')
    await click('Add interview')
    setValue(interview(1).getByLabelText('Date'), '2026-12-19')
    setValue(interview(1).getByLabelText('Time (optional)'), '10:00')
    setValue(interview(3).getByLabelText('Date'), '2026-12-12')

    await click('Save')

    expect(onSave.mock.calls[0][0].interviewDates).toEqual([
      { date: '2026-12-19', time: '10:00' },
      { date: '2026-12-12', time: null },
    ])
  })

  it('removes only the chosen row and keeps the focus in the form', async () => {
    const { onSave } = openForm()
    await fillInRequired()
    await click('Add interview')
    await click('Add interview')
    setValue(interview(1).getByLabelText('Date'), '2026-12-19')
    setValue(interview(2).getByLabelText('Date'), '2026-12-12')

    await userEvent.click(interview(1).getByRole('button', { name: 'Remove' }))

    expect(interview(1).getByLabelText('Date')).toHaveValue('2026-12-12')
    expect(
      screen.queryByRole('group', { name: 'Interview 2' }),
    ).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add interview' })).toHaveFocus()

    await click('Save')
    expect(onSave.mock.calls[0][0].interviewDates).toEqual([
      { date: '2026-12-12', time: null },
    ])
  })

  it('marks the row without a date when the server refuses it', async () => {
    const text = 'Enter a date for every interview.'
    const { onSave } = openForm({ errors: { interviewDates: [text] } })
    await fillInRequired()
    await click('Add interview')
    await click('Add interview')
    setValue(interview(1).getByLabelText('Date'), '2026-12-19')
    setValue(interview(2).getByLabelText('Time (optional)'), '10:00')

    await click('Save')

    expect(onSave.mock.calls[0][0].interviewDates).toEqual([
      { date: '2026-12-19', time: null },
      { date: '', time: '10:00' },
    ])
    expect(interview(1).getByLabelText('Date')).toBeValid()
    expect(interview(2).getByLabelText('Date')).toHaveAccessibleDescription(text)
    expect(interview(2).getByLabelText('Date')).toHaveFocus()
  })

  it('marks every row when the server refuses rows with dates', async () => {
    const text = 'Enter a valid date.'
    openForm({ errors: { interviewDates: [text] } })
    await fillInRequired()
    await click('Add interview')
    await click('Add interview')
    setValue(interview(1).getByLabelText('Date'), '2026-12-19')
    setValue(interview(2).getByLabelText('Date'), '1899-12-31')

    await click('Save')

    expect(interview(1).getByLabelText('Date')).toHaveAccessibleDescription(text)
    expect(interview(2).getByLabelText('Date')).toHaveAccessibleDescription(text)
    expect(interview(1).getByLabelText('Date')).toHaveFocus()
  })
})

describe('a date or time that is only partly filled in', () => {
  const VALID_DATE = 'Enter a valid date.'
  const VALID_TIME = 'Enter a valid time.'

  // jsdom has no partly filled dates. In a browser the value is then empty.
  function fillInPartly(element: HTMLElement) {
    setValue(element, '')
    Object.defineProperty(element, 'validity', {
      configurable: true,
      value: { badInput: true },
    })
  }

  it.each(['Application date', 'Deadline'])(
    'is refused for "%s"',
    async (label) => {
      const { onSave } = openForm()
      await fillInRequired()
      fillInPartly(field(label))

      await click('Save')

      expect(field(label)).toHaveAccessibleDescription(VALID_DATE)
      expect(field(label)).toHaveFocus()
      expect(screen.queryByText(REQUIRED)).not.toBeInTheDocument()
      expect(onSave).not.toHaveBeenCalled()
    },
  )

  it('is refused for the optional date of a wish', async () => {
    const { onSave } = openForm()
    await fillInRequired()
    await choose('Status', 'Wishlist')
    fillInPartly(field('Application date (optional)'))

    await click('Save')

    expect(field('Application date (optional)')).toHaveAccessibleDescription(
      VALID_DATE,
    )
    expect(onSave).not.toHaveBeenCalled()
  })

  it.each([
    ['Date', 'Time (optional)', VALID_DATE],
    ['Time (optional)', 'Date', VALID_TIME],
  ])(
    'is refused for "%s" of an interview that is otherwise empty',
    async (wrong, other, text) => {
      const { onSave } = openForm()
      await fillInRequired()
      await click('Add interview')
      await click('Add interview')
      fillInPartly(interview(2).getByLabelText(wrong))

      await click('Save')

      expect(screen.getAllByText(text)).toHaveLength(1)
      expect(interview(2).getByLabelText(wrong)).toHaveAccessibleDescription(text)
      expect(interview(2).getByLabelText(wrong)).toHaveFocus()
      expect(interview(2).getByLabelText(other)).not.toHaveAccessibleDescription()
      expect(interview(1).getByLabelText(wrong)).not.toHaveAccessibleDescription()
      expect(onSave).not.toHaveBeenCalled()
    },
  )

  it('is shown together with empty required fields', async () => {
    const { onSave } = openForm()
    fillInPartly(field('Deadline'))

    await click('Save')

    expect(screen.getAllByText(REQUIRED)).toHaveLength(4)
    expect(field('Deadline')).toHaveAccessibleDescription(VALID_DATE)
    expect(field('Company')).toHaveFocus()
    expect(onSave).not.toHaveBeenCalled()
  })

  it('can be saved after it was corrected', async () => {
    const { onSave } = openForm()
    await fillInRequired()
    fillInPartly(field('Deadline'))
    await click('Save')

    setValue(field('Deadline'), '2026-12-31')
    Object.defineProperty(field('Deadline'), 'validity', {
      configurable: true,
      value: { badInput: false },
    })
    await click('Save')

    expect(onSave).toHaveBeenCalledOnce()
    expect(onSave.mock.calls[0][0].deadline).toBe('2026-12-31')
    expect(screen.queryByText(VALID_DATE)).not.toBeInTheDocument()
  })
})

it('"Cancel" sends nothing', async () => {
  const { onSave, onCancel } = openForm()
  await fillInRequired()

  await click('Cancel')

  expect(onCancel).toHaveBeenCalledOnce()
  expect(onSave).not.toHaveBeenCalled()
})
