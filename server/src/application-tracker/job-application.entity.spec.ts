import { ApplicationStatus } from './application-tracker.enums';
import { JobApplication } from './job-application.entity';

const { WISHLIST, APPLIED, INTERVIEW, OFFER, ACCEPTED, REJECTED, WITHDRAWN } =
  ApplicationStatus;

/** An application that had these statuses, one after the other. */
function applicationWith(...statuses: ApplicationStatus[]): JobApplication {
  const application = new JobApplication();
  for (const status of statuses) {
    application.changeStatus(status);
  }
  return application;
}

function historyOf(application: JobApplication): ApplicationStatus[] {
  return application.statusHistory.map((change) => change.status);
}

describe('JobApplication.changeStatus', () => {
  const now = new Date('2026-12-19T10:00:00Z');

  beforeEach(() => {
    jest.useFakeTimers({ now });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('gives a new application its status and one entry', () => {
    const application = applicationWith(APPLIED);

    expect(application.status).toBe(APPLIED);
    expect(application.statusHistory).toEqual([
      { status: APPLIED, changedAt: now },
    ]);
  });

  it('adds an entry with the time of each change', () => {
    const application = applicationWith(WISHLIST);
    const later = new Date('2026-12-20T08:30:00Z');
    jest.setSystemTime(later);

    application.changeStatus(APPLIED);

    expect(application.status).toBe(APPLIED);
    expect(application.statusHistory).toEqual([
      { status: WISHLIST, changedAt: now },
      { status: APPLIED, changedAt: later },
    ]);
  });

  it('adds nothing for the same status', () => {
    const application = applicationWith(APPLIED);
    jest.setSystemTime(new Date('2026-12-20T08:30:00Z'));

    application.changeStatus(APPLIED);

    expect(application.status).toBe(APPLIED);
    expect(application.statusHistory).toEqual([
      { status: APPLIED, changedAt: now },
    ]);
  });

  it('can go back and keeps the earlier entries', () => {
    const application = applicationWith(APPLIED, REJECTED, INTERVIEW, APPLIED);

    expect(application.status).toBe(APPLIED);
    expect(historyOf(application)).toEqual([
      APPLIED,
      REJECTED,
      INTERVIEW,
      APPLIED,
    ]);
  });

  it('refuses a saved application without its loaded history', () => {
    const application = new JobApplication();
    application.status = APPLIED;

    expect(() => application.changeStatus(INTERVIEW)).toThrow();
    expect(application.status).toBe(APPLIED);
  });
});

describe('JobApplication.getProgress', () => {
  it.each([
    [WISHLIST, 0],
    [APPLIED, 25],
    [INTERVIEW, 50],
    [OFFER, 75],
    [ACCEPTED, 100],
  ])('for the status %s is %i', (status, expected) => {
    expect(applicationWith(status).getProgress()).toBe(expected);
  });

  it.each([
    ['a step back', [OFFER, APPLIED], 25],
    ['Rejected after an interview', [INTERVIEW, REJECTED], 50],
    ['Withdrawn and then Rejected', [OFFER, WITHDRAWN, REJECTED], 75],
    ['the last step, not the highest one', [OFFER, APPLIED, REJECTED], 25],
    ['added as Rejected', [REJECTED], 25],
    ['added as Withdrawn', [WITHDRAWN], 25],
    ['added as Rejected and then Withdrawn', [REJECTED, WITHDRAWN], 25],
    ['a wish that was withdrawn', [WISHLIST, WITHDRAWN], 0],
    ['a step after Rejected', [APPLIED, REJECTED, INTERVIEW], 50],
  ])('for %s', (_, statuses, expected) => {
    expect(applicationWith(...statuses).getProgress()).toBe(expected);
  });
});
