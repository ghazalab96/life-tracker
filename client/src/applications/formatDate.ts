const DAY: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
}

// A day has no time zone. It is read as UTC and shown as UTC, so it stays the
// same day everywhere.
const dayFormat = new Intl.DateTimeFormat('en-GB', { ...DAY, timeZone: 'UTC' })

/** Shows a day such as '2026-12-19' as "19 December 2026". */
export function formatDay(date: string): string {
  return dayFormat.format(new Date(`${date}T00:00:00Z`))
}

/** The day of an ISO time, in the time zone of the person who looks at it. */
export function formatLocalDay(isoTime: string): string {
  return new Intl.DateTimeFormat('en-GB', DAY).format(new Date(isoTime))
}

/** Today as 'YYYY-MM-DD', in the time zone of the person. */
export function today(): string {
  const now = new Date()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${month}-${day}`
}
