import { render, screen } from '@testing-library/react'
import { createRef } from 'react'
import { describe, expect, it } from 'vitest'
import TextField from './TextField.tsx'

describe('TextField', () => {
  it('links the label to the input and passes props and ref to it', () => {
    const ref = createRef<HTMLInputElement>()
    render(<TextField label="Email" name="email" type="email" ref={ref} />)

    const input = screen.getByLabelText('Email')
    expect(input).toHaveAttribute('name', 'email')
    expect(input).toHaveAttribute('type', 'email')
    expect(ref.current).toBe(input)
  })

  it('is valid and has no description without errors', () => {
    render(<TextField label="Email" errors={[]} />)

    const input = screen.getByLabelText('Email')
    expect(input).toBeValid()
    expect(input).not.toHaveAttribute('aria-describedby')
  })

  it('links the help text, also together with an error', () => {
    const { rerender } = render(<TextField label="Email" help="Your own." />)
    const input = screen.getByLabelText('Email')
    expect(input).toHaveAccessibleDescription('Your own.')
    expect(input).toBeValid()

    rerender(<TextField label="Email" help="Your own." errors={['Too long.']} />)
    expect(input).toHaveAccessibleDescription('Your own. Too long.')
  })

  it('links every error text to its own input', () => {
    render(
      <>
        <TextField label="Username" errors={['Too short.', 'Already in use.']} />
        <TextField label="Email" errors={['Enter a valid email address.']} />
      </>,
    )

    const username = screen.getByLabelText('Username')
    const email = screen.getByLabelText('Email')
    expect(username).toBeInvalid()
    expect(username).toHaveAccessibleDescription('Too short. Already in use.')
    expect(email).toBeInvalid()
    expect(email).toHaveAccessibleDescription('Enter a valid email address.')
  })
})
