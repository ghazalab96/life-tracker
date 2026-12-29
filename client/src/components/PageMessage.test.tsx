import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import PageMessage from './PageMessage.tsx'

describe('PageMessage', () => {
  it('shows a new message inside the live region that was already there', () => {
    const { container, rerender } = render(<PageMessage />)
    const region = container.querySelector('[aria-live="polite"]')
    expect(region).toBeEmptyDOMElement()

    rerender(<PageMessage kind="error" message="Please try again later." />)

    expect(region).toContainElement(screen.getByText('Please try again later.'))
  })
})
