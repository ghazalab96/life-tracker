import type { INestApplication } from '@nestjs/common';
import { Client } from 'pg';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import type { User } from '../src/account/user.entity';
import type { ApplicationInfo } from '../src/application-tracker/application-info';
import { ApplicationStatus } from '../src/application-tracker/application-tracker.enums';
import { JobApplication } from '../src/application-tracker/job-application.entity';
import { StatusChange } from '../src/application-tracker/status-change.entity';
import type { Tracker } from '../src/tracker-core/tracker.entity';
import { startSession } from './support/start-session';
import { createTestApp, truncateTables } from './support/test-app';
import {
  createTracker,
  type Method,
  saveUser,
  sendToTrackers,
} from './support/trackers';

const NOT_FOUND = { error: 'not_found' };
const REQUIRED = ['This field is required.'];
const ISO_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;

const REQUIRED_DATA = {
  company: 'Bluepeak',
  position: 'Developer',
  jobType: 'WORKING_STUDENT',
  applicationDate: '2026-12-01',
};
const NO_OPTIONAL_DATA = {
  interviewDates: [],
  deadline: null,
  link: null,
  location: null,
  contactPerson: null,
  salary: null,
  documents: null,
};
const ALL_DATA = {
  ...REQUIRED_DATA,
  interviewDates: [
    { date: '2026-12-12', time: null },
    { date: '2026-12-19', time: '10:00' },
  ],
  deadline: '2026-12-31',
  link: 'https://bluepeak.example/jobs/1',
  location: 'Berlin',
  contactPerson: 'Ms Berger, hr@bluepeak.example',
  salary: 'about 2,500 € per month',
  documents: 'CV v3, cover letter',
};

describe('Application endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let anna: User;
  let tracker: Tracker;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateTables(app);
    anna = await saveUser(app, 'anna');
    tracker = await createTracker(app, anna);
  });

  afterAll(async () => {
    await app?.close();
  });

  /** Sends a request to the applications of a tracker as Anna, its Owner. */
  function send(method: Method, path = '', body?: object, to = tracker) {
    return sendToTrackers(
      app,
      method,
      `/${to.id}/applications${path}`,
      anna,
      body,
    );
  }

  async function add(
    data: object = {},
    to = tracker,
  ): Promise<ApplicationInfo> {
    const response = await send('post', '', { ...REQUIRED_DATA, ...data }, to);
    expect(response.status).toBe(201);
    return response.body as ApplicationInfo;
  }

  function statuses(application: ApplicationInfo): string[] {
    return application.statusHistory.map(({ status }) => status);
  }

  describe('POST /applications', () => {
    it('adds an application with all data', async () => {
      const before = Date.now();

      const response = await send('post', '', {
        ...ALL_DATA,
        // The answer has them in the order of date and time.
        interviewDates: ALL_DATA.interviewDates.toReversed(),
        status: 'INTERVIEW',
        unknownField: 'ignored',
      });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        ...ALL_DATA,
        id: 1,
        status: 'INTERVIEW',
        progress: 50,
        statusHistory: [
          { status: 'INTERVIEW', changedAt: expect.stringMatching(ISO_TIME) },
        ],
      });
      const { statusHistory } = response.body as ApplicationInfo;
      const changedAt = Date.parse(statusHistory[0].changedAt);
      expect(changedAt).toBeGreaterThanOrEqual(before);
      expect(changedAt).toBeLessThanOrEqual(Date.now());
      // It was saved like this, too.
      expect((await send('get', '/1')).body).toEqual(response.body);
    });

    it('needs only the required data and takes the status Applied', async () => {
      const response = await send('post', '', REQUIRED_DATA);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        ...REQUIRED_DATA,
        ...NO_OPTIONAL_DATA,
        id: 1,
        status: 'APPLIED',
        progress: 25,
        statusHistory: [
          { status: 'APPLIED', changedAt: expect.stringMatching(ISO_TIME) },
        ],
      });
      expect((await send('get', '/1')).body).toEqual(response.body);
    });

    it('adds a wish without a date', async () => {
      const application = await add({
        status: 'WISHLIST',
        applicationDate: null,
      });

      expect(application).toMatchObject({
        status: 'WISHLIST',
        progress: 0,
        applicationDate: null,
      });
      expect(statuses(application)).toEqual(['WISHLIST']);
    });

    it('keeps the memberships of the tracker', async () => {
      const ben = await saveUser(app, 'ben');
      await dataSource.query(
        `INSERT INTO membership (tracker_id, user_id, role) VALUES ($1, $2, 'EDITOR')`,
        [tracker.id, ben.id],
      );

      await add();

      await expect(
        dataSource.query('SELECT user_id FROM membership ORDER BY user_id'),
      ).resolves.toEqual([{ user_id: anna.id }, { user_id: ben.id }]);
    });

    it.each([
      [
        'no body',
        undefined,
        {
          company: REQUIRED,
          position: REQUIRED,
          jobType: REQUIRED,
          applicationDate: REQUIRED,
        },
      ],
      [
        'several wrong fields',
        {
          ...REQUIRED_DATA,
          company: ' ',
          link: 'javascript:alert(1)',
          interviewDates: [{ date: null, time: '10:00' }],
        },
        {
          company: REQUIRED,
          link: ['Enter a link that starts with http:// or https://.'],
          interviewDates: ['Enter a date for every interview.'],
        },
      ],
      [
        'an unknown job type and status',
        { ...REQUIRED_DATA, jobType: 'HOBBY', status: 'GHOSTED' },
        {
          jobType: ['Choose a value from the list.'],
          status: ['Choose a value from the list.'],
        },
      ],
      [
        'Rejected without a date',
        { ...REQUIRED_DATA, applicationDate: null, status: 'REJECTED' },
        { applicationDate: REQUIRED },
      ],
      [
        '30 February',
        { ...REQUIRED_DATA, applicationDate: '2026-02-30' },
        { applicationDate: ['Enter a valid date.'] },
      ],
    ])('refuses %s and saves nothing', async (_, body, errors) => {
      const response = await send('post', '', body);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ errors });
      await expect(
        dataSource.getRepository(JobApplication).count(),
      ).resolves.toBe(0);
      await expect(
        dataSource.getRepository(StatusChange).count(),
      ).resolves.toBe(0);
    });
  });

  describe('GET /applications', () => {
    it('lists the applications of this tracker, newest first', async () => {
      const other = await createTracker(app, anna);
      const first = await add({ company: 'Zeta' });
      await add({ company: 'Secret' }, other);
      const last = await add({
        ...ALL_DATA,
        company: 'Alpha',
        status: 'OFFER',
      });

      const response = await send('get');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        applications: [
          {
            id: last.id,
            company: 'Alpha',
            position: 'Developer',
            jobType: 'WORKING_STUDENT',
            status: 'OFFER',
            progress: 75,
          },
          {
            id: first.id,
            company: 'Zeta',
            position: 'Developer',
            jobType: 'WORKING_STUDENT',
            status: 'APPLIED',
            progress: 25,
          },
        ],
      });
    });

    it('answers an empty list', async () => {
      const response = await send('get');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ applications: [] });
    });

    describe('with many applications', () => {
      /** Each one was Wishlist, Applied, Interview, Offer and then Rejected. */
      async function addMany(count: number): Promise<void> {
        await dataSource.query(
          `INSERT INTO job_application
             (tracker_id, company, position, job_type, status, documents)
           SELECT $1, 'Company ' || n, 'Developer', 'OTHER', 'REJECTED',
                  repeat('x', 2000)
           FROM generate_series(1, $2::int) AS n`,
          [tracker.id, count],
        );
        await dataSource.query(
          `INSERT INTO status_change (application_id, status, changed_at)
           SELECT a.id, s.status, now()
           FROM job_application a,
                unnest(ARRAY['WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER',
                             'REJECTED']) WITH ORDINALITY AS s (status, n)
           WHERE a.tracker_id = $1
           ORDER BY s.n, a.id`,
          [tracker.id],
        );
      }

      async function measureList(cookie: string) {
        const queries = jest.spyOn(Client.prototype, 'query');
        const start = performance.now();
        const response = await request(app.getHttpServer())
          .get(`/api/trackers/${tracker.id}/applications`)
          .set('Cookie', cookie);
        const milliseconds = performance.now() - start;
        const queryCount = queries.mock.calls.length;
        queries.mockRestore();
        const { applications } = response.body as {
          applications: { progress: number }[];
        };
        return { applications, milliseconds, queryCount };
      }

      it('answers 500 within 2 seconds, with as many queries as 1', async () => {
        const cookie = await startSession(app, anna);
        await addMany(1);
        const one = await measureList(cookie);
        await truncateApplications();
        await addMany(500);

        const many = await measureList(cookie);

        expect(one.applications).toHaveLength(1);
        expect(many.applications).toHaveLength(500);
        expect(many.applications.every((a) => a.progress === 75)).toBe(true);
        expect(many.milliseconds).toBeLessThan(2000);
        expect(one.queryCount).toBeGreaterThan(0);
        expect(many.queryCount).toBe(one.queryCount);
      });

      async function truncateApplications(): Promise<void> {
        await dataSource.getRepository(JobApplication).deleteAll();
      }
    });
  });

  describe('GET /applications/:applicationId', () => {
    it('answers all data with the history, newest first', async () => {
      const { id } = await add({ ...ALL_DATA, status: 'WISHLIST' });
      const applications = dataSource.getRepository(JobApplication);
      for (const status of [
        ApplicationStatus.APPLIED,
        ApplicationStatus.REJECTED,
      ]) {
        const application = await applications.findOneOrFail({
          where: { id },
          relations: { statusHistory: true },
          order: { statusHistory: { id: 'ASC' } },
        });
        application.changeStatus(status);
        await applications.save(application);
      }

      const response = await send('get', `/${id}`);

      expect(response.status).toBe(200);
      const changedAt = expect.stringMatching(ISO_TIME) as string;
      expect(response.body).toEqual({
        ...ALL_DATA,
        id,
        status: 'REJECTED',
        progress: 25,
        statusHistory: [
          { status: 'REJECTED', changedAt },
          { status: 'APPLIED', changedAt },
          { status: 'WISHLIST', changedAt },
        ],
      });
    });

    it('does not find an application of another tracker', async () => {
      const other = await createTracker(app, anna);
      const { id } = await add({}, other);

      const response = await send('get', `/${id}`);

      expect(response.status).toBe(404);
      expect(response.body).toEqual(NOT_FOUND);
    });

    it.each(['999', 'abc', '0', '2147483648'])(
      'answers not_found for the id %s',
      async (id) => {
        await add();

        const response = await send('get', `/${id}`);

        expect(response.status).toBe(404);
        expect(response.body).toEqual(NOT_FOUND);
      },
    );
  });
});
