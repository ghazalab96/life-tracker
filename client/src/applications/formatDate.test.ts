import { afterEach, describe, expect, it, vi } from 'vitest'
import { formatDay, formatLocalDay, today } from './formatDate.ts'

// West and east of UTC, as far away as possible.
const WEST = 'Pacific/Pago_Pago' // 11 hours behind
const EAST = 'Pacific/Kiritimati' // 14 hours ahead

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllEnvs()
})

describe.each([
  [WEST, 660, '18 December 2026', '2026-12-18'],
  [EAST, -840, '20 December 2026', '2026-12-20'],
])('in the time zone %s', (zone, offset, localDay, localDate) => {
  it('shows a day as the same day', () => {
    vi.stubEnv('TZ', zone)
    expect(new Date().getTimezoneOffset()).toBe(offset)

    expect(formatDay('2026-12-19')).toBe('19 December 2026')
    expect(formatDay('1900-01-01')).toBe('1 January 1900')
    expect(formatDay('2100-12-31')).toBe('31 December 2100')
  })

  it('uses the day of the person for a moment and for today', () => {
    vi.stubEnv('TZ', zone)
    const moment = '2026-12-19T10:30:00.000Z'
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(moment) })

    expect(formatLocalDay(moment)).toBe(localDay)
    expect(today()).toBe(localDate)
  })
})

it('writes today with two digits for month and day', () => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 2, 12) })

  expect(today()).toBe('2027-01-02')
})
