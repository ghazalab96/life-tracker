import type { INestApplication } from '@nestjs/common';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import type { Account } from '../src/account/account.entity';
import type { User } from '../src/account/user.entity';
import { Role } from '../src/tracker-core/tracker-core.enums';
import type { Tracker } from '../src/tracker-core/tracker.entity';
import { createTestApp, truncateTables } from './support/test-app';
import {
  addMember,
  createTracker,
  type Method,
  saveAdministrator,
  saveUser,
  sendToTrackers,
} from './support/trackers';

const NOT_FOUND = [404, { error: 'not_found' }];
const NO_PERMISSION = [403, { error: 'no_permission' }];
const NOT_LOGGED_IN = [401, { error: 'not_logged_in' }];

const APPLICATION = {
  company: 'Bluepeak',
  position: 'Developer',
  jobType: 'OTHER',
  applicationDate: '2026-12-01',
};

/**
 * Every endpoint of a tracker (NFR-05). Add a line for each new one. Paths
 * start after `/api/trackers/:trackerId`; the tracker has one application, with
 * the id 1. `success` is the status for a person who may use the endpoint.
 */
const ENDPOINTS: {
  method: Method;
  path: string;
  body?: object;
  success: number;
}[] = [
  { method: 'get', path: '/applications', success: 200 },
  { method: 'post', path: '/applications', body: APPLICATION, success: 201 },
  { method: 'get', path: '/applications/1', success: 200 },
  {
    method: 'put',
    path: '/applications/1',
    body: { ...APPLICATION, company: 'Changed' },
    success: 200,
  },
  {
    method: 'put',
    path: '/applications/1/status',
    body: { status: 'INTERVIEW' },
    success: 200,
  },
  { method: 'delete', path: '/applications/1', success: 200 },
];
const CHANGES = ENDPOINTS.filter(({ method }) => method !== 'get');

describe('Access to the endpoints of a tracker (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let owner: User;
  let tracker: Tracker;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateTables(app);
    owner = await saveUser(app, 'owner');
    tracker = await createTracker(app, owner);
    const added = await send(
      { method: 'post', path: '/applications', body: APPLICATION },
      owner,
    );
    expect(added.status).toBe(201);
    expect(added.body).toMatchObject({ id: 1 });
  });

  afterAll(async () => {
    await app?.close();
  });

  function send(
    { method, path, body }: { method: Method; path: string; body?: object },
    account?: Account,
  ) {
    return sendToTrackers(app, method, `/${tracker.id}${path}`, account, body);
  }

  async function member(role: Role): Promise<User> {
    if (role === Role.OWNER) {
      return owner;
    }
    const user = await saveUser(app, 'member');
    await addMember(app, tracker, user, role);
    return user;
  }

  /** Everything that is stored about applications. */
  async function storedData(): Promise<unknown> {
    return {
      applications: await dataSource.query(
        'SELECT * FROM job_application ORDER BY id',
      ),
      changes: await dataSource.query(
        'SELECT * FROM status_change ORDER BY id',
      ),
    };
  }

  describe.each(ENDPOINTS)('$method $path', (endpoint) => {
    const isChange = endpoint.method !== 'get';

    it.each([
      ['a User who is no member', () => saveUser(app, 'stranger'), NOT_FOUND],
      ['an Administrator', () => saveAdministrator(app, 'admin'), NOT_FOUND],
      ['a person without a login', () => undefined, NOT_LOGGED_IN],
    ])('refuses %s', async (_, getAccount, answer) => {
      const account = await getAccount();
      const before = await storedData();

      const response = await send(endpoint, account);

      expect([response.status, response.body]).toEqual(answer);
      await expect(storedData()).resolves.toEqual(before);
    });

    it.each([Role.OWNER, Role.EDITOR])('works for the %s', async (role) => {
      const response = await send(endpoint, await member(role));

      expect(response.status).toBe(endpoint.success);
    });

    it(`${isChange ? 'refuses' : 'works for'} a Viewer`, async () => {
      const viewer = await member(Role.VIEWER);
      const before = await storedData();

      const response = await send(endpoint, viewer);

      if (isChange) {
        expect([response.status, response.body]).toEqual(NO_PERMISSION);
      } else {
        expect(response.status).toBe(endpoint.success);
      }
      await expect(storedData()).resolves.toEqual(before);
    });
  });

  it.each(CHANGES)(
    '$method $path answers a Viewer with wrong input no_permission',
    async (endpoint) => {
      const viewer = await member(Role.VIEWER);

      const response = await send({ ...endpoint, body: {} }, viewer);

      expect([response.status, response.body]).toEqual(NO_PERMISSION);
    },
  );
});
