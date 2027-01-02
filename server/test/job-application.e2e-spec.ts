import type { INestApplication } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { ApplicationTracker } from '../src/application-tracker/application-tracker.entity';
import {
  ApplicationStatus,
  JobType,
} from '../src/application-tracker/application-tracker.enums';
import { JobApplication } from '../src/application-tracker/job-application.entity';
import { StatusChange } from '../src/application-tracker/status-change.entity';
import { createTestApp, truncateTables } from './support/test-app';

const CHECK_VIOLATION = '23514';

describe('Job application tables (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let tracker: ApplicationTracker;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateTables(app);
    tracker = await saveTracker('Job hunt');
  });

  afterAll(async () => {
    await app?.close();
  });

  function saveTracker(name: string): Promise<ApplicationTracker> {
    const trackers = dataSource.getRepository(ApplicationTracker);
    return trackers.save(trackers.create({ name }));
  }

  function saveApplication(
    data: Partial<JobApplication> = {},
    statuses = [ApplicationStatus.APPLIED],
  ): Promise<JobApplication> {
    const applications = dataSource.getRepository(JobApplication);
    const application = applications.create({
      trackerId: tracker.id,
      company: 'Bluepeak',
      position: 'Developer',
      jobType: JobType.OTHER,
      ...data,
    });
    for (const status of statuses) {
      application.changeStatus(status);
    }
    return applications.save(application);
  }

  function loadApplication(id: number): Promise<JobApplication> {
    return dataSource.getRepository(JobApplication).findOneOrFail({
      where: { id },
      relations: { statusHistory: true },
      order: { statusHistory: { id: 'ASC' } },
    });
  }

  async function expectCheckViolation(
    query: Promise<unknown>,
    constraint: string,
  ): Promise<void> {
    const error: unknown = await query.then(
      () => undefined,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(QueryFailedError);
    expect((error as QueryFailedError).driverError).toMatchObject({
      code: CHECK_VIOLATION,
      constraint,
    });
  }

  it('reads an application with all data back as it was saved', async () => {
    const data = {
      company: 'Bluepeak',
      position: 'Developer',
      jobType: JobType.WORKING_STUDENT,
      applicationDate: '2026-12-01',
      deadline: '2026-12-31',
      interviewDates: [
        { date: '2026-12-12', time: null },
        { date: '2026-12-19', time: '10:00' },
      ],
      link: 'https://bluepeak.example/jobs/1',
      location: 'Berlin',
      contactPerson: 'Ms Berger, hr@bluepeak.example',
      salary: 'about 2,500 € per month',
      documents: 'CV v3, cover letter',
    };
    const { id } = await saveApplication(data);

    const application = await loadApplication(id);

    expect(application).toBeInstanceOf(JobApplication);
    expect(application).toEqual({
      ...data,
      id,
      trackerId: tracker.id,
      status: ApplicationStatus.APPLIED,
      statusHistory: [
        {
          id: 1,
          applicationId: id,
          status: ApplicationStatus.APPLIED,
          changedAt: expect.any(Date),
        },
      ],
    });
  });

  it('needs no optional data', async () => {
    const { id } = await saveApplication();

    await expect(loadApplication(id)).resolves.toMatchObject({
      applicationDate: null,
      deadline: null,
      interviewDates: [],
      link: null,
      location: null,
      contactPerson: null,
      salary: null,
      documents: null,
    });
  });

  // The first and the last day, a leap day, and days when clocks change.
  it.each([
    '1900-01-01',
    '2026-03-29',
    '2026-10-25',
    '2028-02-29',
    '2100-12-31',
  ])('gives the date %s back as the same text', async (date) => {
    const { id } = await saveApplication({
      applicationDate: date,
      deadline: date,
    });

    await expect(loadApplication(id)).resolves.toMatchObject({
      applicationDate: date,
      deadline: date,
    });
    await expect(
      dataSource.query(
        'SELECT application_date::text AS date FROM job_application',
      ),
    ).resolves.toEqual([{ date }]);
  });

  it('saves a later change of the status with the whole history', async () => {
    const { id } = await saveApplication({}, [
      ApplicationStatus.WISHLIST,
      ApplicationStatus.INTERVIEW,
    ]);
    const application = await loadApplication(id);

    application.changeStatus(ApplicationStatus.REJECTED);
    await dataSource.getRepository(JobApplication).save(application);

    const saved = await loadApplication(id);
    expect(saved.status).toBe(ApplicationStatus.REJECTED);
    expect(saved.statusHistory.map((change) => change.status)).toEqual([
      ApplicationStatus.WISHLIST,
      ApplicationStatus.INTERVIEW,
      ApplicationStatus.REJECTED,
    ]);
    expect(saved.getProgress()).toBe(50);
  });

  it('accepts every known job type and refuses an unknown one', async () => {
    for (const jobType of Object.values(JobType)) {
      await saveApplication({ jobType });
    }

    await expectCheckViolation(
      saveApplication({ jobType: 'HOBBY' as JobType }),
      'CHK_job_application_job_type',
    );
  });

  it('accepts every known status and refuses an unknown one', async () => {
    for (const status of Object.values(ApplicationStatus)) {
      await saveApplication({}, [status]);
    }

    await expectCheckViolation(
      dataSource.query("UPDATE job_application SET status = 'GHOSTED'"),
      'CHK_job_application_status',
    );
    await expectCheckViolation(
      dataSource.query("UPDATE status_change SET status = 'GHOSTED'"),
      'CHK_status_change_status',
    );
  });

  it('deletes the applications together with their tracker', async () => {
    await saveApplication();
    const other = await saveTracker('Other');
    const left = await saveApplication({ trackerId: other.id });

    await dataSource.getRepository(ApplicationTracker).delete(tracker.id);

    const applications = await dataSource.getRepository(JobApplication).find();
    expect(applications.map(({ id }) => id)).toEqual([left.id]);
    const changes = await dataSource.getRepository(StatusChange).find();
    expect(changes.map((change) => change.applicationId)).toEqual([left.id]);
  });

  it('deletes the history together with its application', async () => {
    const deleted = await saveApplication({}, [
      ApplicationStatus.WISHLIST,
      ApplicationStatus.APPLIED,
    ]);
    const left = await saveApplication();

    await dataSource.getRepository(JobApplication).delete(deleted.id);

    const changes = await dataSource.getRepository(StatusChange).find();
    expect(changes.map((change) => change.applicationId)).toEqual([left.id]);
  });
});
