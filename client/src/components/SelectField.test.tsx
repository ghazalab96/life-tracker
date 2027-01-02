import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import SelectField from './SelectField.tsx'

const OPTIONS = { RED: 'Red', DARK_BLUE: 'Dark blue' }

const entries = (label: string) =>
  within(screen.getByLabelText(label))
    .getAllByRole<HTMLOptionElement>('option')
    .map(({ value, text }) => [value, text])

describe('SelectField', () => {
  it('links the label to the list and passes props and ref to it', () => {
    const ref = createRef<HTMLSelectElement>()
    render(<SelectField label="Colour" name="colour" options={OPTIONS} ref={ref} />)

    const list = screen.getByLabelText('Colour')
    expect(list).toHaveAttribute('name', 'colour')
    expect(ref.current).toBe(list)
  })

  it('offers the values with their texts, in their order', async () => {
    render(<SelectField label="Colour" options={OPTIONS} />)

    expect(entries('Colour')).toEqual([
      ['RED', 'Red'],
      ['DARK_BLUE', 'Dark blue'],
    ])
    await userEvent.selectOptions(screen.getByLabelText('Colour'), 'Dark blue')
    expect(screen.getByLabelText('Colour')).toHaveValue('DARK_BLUE')
  })

  it('starts with the placeholder, which has no value', () => {
    render(
      <SelectField label="Colour" options={OPTIONS} placeholder="Please choose" />,
    )

    expect(entries('Colour')[0]).toEqual(['', 'Please choose'])
    expect(screen.getByLabelText('Colour')).toHaveValue('')
  })

  it('is valid and has no description without errors', () => {
    render(<SelectField label="Colour" options={OPTIONS} errors={[]} />)

    const list = screen.getByLabelText('Colour')
    expect(list).toBeValid()
    expect(list).not.toHaveAttribute('aria-describedby')
  })

  it('links every error text to its own list', () => {
    render(
      <>
        <SelectField label="Colour" options={OPTIONS} errors={['One.', 'Two.']} />
        <SelectField label="Size" options={{ S: 'Small' }} errors={['Three.']} />
      </>,
    )

    expect(screen.getByLabelText('Colour')).toBeInvalid()
    expect(screen.getByLabelText('Colour')).toHaveAccessibleDescription(
      'One. Two.',
    )
    expect(screen.getByLabelText('Size')).toHaveAccessibleDescription('Three.')
  })
})
