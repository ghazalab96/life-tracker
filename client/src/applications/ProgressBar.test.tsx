import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import ProgressBar from './ProgressBar.tsx'

describe('ProgressBar', () => {
  it.each([0, 50, 100])('shows %i %%', (progress) => {
    render(<ProgressBar progress={progress} />)

    const bar = screen.getByRole('progressbar', { name: 'Progress' })
    expect(bar).toHaveAttribute('aria-valuenow', String(progress))
    expect(bar).toHaveAttribute('aria-valuemin', '0')
    expect(bar).toHaveAttribute('aria-valuemax', '100')
    expect(bar.firstElementChild).toHaveStyle({ width: `${progress}%` })
    expect(screen.getByText(`${progress} %`)).toBeVisible()
  })
})
