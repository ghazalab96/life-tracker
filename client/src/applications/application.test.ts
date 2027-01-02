import { describe, expect, it } from 'vitest'
import { JOB_TYPE_NAMES, STATUS_NAMES } from './application.ts'

// Compared as lists, because the form offers the values in this order.
describe('JOB_TYPE_NAMES', () => {
  it('has the name of every job type', () => {
    expect(Object.entries(JOB_TYPE_NAMES)).toEqual([
      ['INTERNSHIP', 'Internship'],
      ['WORKING_STUDENT', 'Working student'],
      ['PART_TIME', 'Part-time'],
      ['FULL_TIME', 'Full-time'],
      ['FREELANCE', 'Freelance'],
      ['OTHER', 'Other'],
    ])
  })
})

describe('STATUS_NAMES', () => {
  it('has the name of every status', () => {
    expect(Object.entries(STATUS_NAMES)).toEqual([
      ['WISHLIST', 'Wishlist'],
      ['APPLIED', 'Applied'],
      ['INTERVIEW', 'Interview'],
      ['OFFER', 'Offer'],
      ['ACCEPTED', 'Accepted'],
      ['REJECTED', 'Rejected'],
      ['WITHDRAWN', 'Withdrawn'],
    ])
  })
})
