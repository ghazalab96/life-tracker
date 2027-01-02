/** The kind of job. */
export enum JobType {
  INTERNSHIP = 'INTERNSHIP',
  WORKING_STUDENT = 'WORKING_STUDENT',
  PART_TIME = 'PART_TIME',
  FULL_TIME = 'FULL_TIME',
  FREELANCE = 'FREELANCE',
  OTHER = 'OTHER',
}

/** How far a job application is. */
export enum ApplicationStatus {
  WISHLIST = 'WISHLIST',
  APPLIED = 'APPLIED',
  INTERVIEW = 'INTERVIEW',
  OFFER = 'OFFER',
  ACCEPTED = 'ACCEPTED',
  REJECTED = 'REJECTED',
  WITHDRAWN = 'WITHDRAWN',
}
