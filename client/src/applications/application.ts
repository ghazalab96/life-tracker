export type JobType =
  | 'INTERNSHIP'
  | 'WORKING_STUDENT'
  | 'PART_TIME'
  | 'FULL_TIME'
  | 'FREELANCE'
  | 'OTHER'

export type ApplicationStatus =
  | 'WISHLIST'
  | 'APPLIED'
  | 'INTERVIEW'
  | 'OFFER'
  | 'ACCEPTED'
  | 'REJECTED'
  | 'WITHDRAWN'

/** The name to show for each job type, in the order of the list in the form. */
export const JOB_TYPE_NAMES: Record<JobType, string> = {
  INTERNSHIP: 'Internship',
  WORKING_STUDENT: 'Working student',
  PART_TIME: 'Part-time',
  FULL_TIME: 'Full-time',
  FREELANCE: 'Freelance',
  OTHER: 'Other',
}

/** The name to show for each status, in the order of the list in the form. */
export const STATUS_NAMES: Record<ApplicationStatus, string> = {
  WISHLIST: 'Wishlist',
  APPLIED: 'Applied',
  INTERVIEW: 'Interview',
  OFFER: 'Offer',
  ACCEPTED: 'Accepted',
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
}

/**
 * Whether an application with this status must have an application date once it
 * is saved. A wished job can be rejected or withdrawn without being applied for.
 */
export function needsApplicationDate(status: ApplicationStatus): boolean {
  return ['APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED'].includes(status)
}

/** One application in the list of a tracker. */
export type ApplicationSummary = {
  id: number
  company: string
  position: string
  jobType: JobType
  status: ApplicationStatus
  /** In percent: 0, 25, 50, 75 or 100. */
  progress: number
}

/**
 * The data that a person enters. Dates are texts and never a `Date` object,
 * which has a time zone and could show the day before.
 */
export type ApplicationData = {
  company: string
  position: string
  jobType: JobType
  /** 'YYYY-MM-DD' */
  applicationDate: string | null
  /** date: 'YYYY-MM-DD', time: 'HH:MM' */
  interviewDates: { date: string; time: string | null }[]
  /** 'YYYY-MM-DD' */
  deadline: string | null
  link: string | null
  location: string | null
  contactPerson: string | null
  salary: string | null
  documents: string | null
}

/** One application with everything that the details page shows. */
export type Application = ApplicationData & {
  id: number
  status: ApplicationStatus
  /** In percent: 0, 25, 50, 75 or 100. */
  progress: number
  /** Newest first. `changedAt` is an ISO time. */
  statusHistory: { status: ApplicationStatus; changedAt: string }[]
}
