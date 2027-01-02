import { CurrentUser } from '@nestjs/authentication';
import {
  Controller,
  Delete,
  Get,
  HttpCode,
  type INestApplication,
  Logger,
  Module,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import type { Account } from '../src/account/account.entity';
import { TrackerType } from '../src/account/account.enums';
import { Administrator } from '../src/account/administrator.entity';
import { User } from '../src/account/user.entity';
import { ApplicationTracker } from '../src/application-tracker/application-tracker.entity';
import { CurrentTracker } from '../src/tracker-core/current-tracker.decorator';
import { Membership } from '../src/tracker-core/membership.entity';
import { TrackerAccess } from '../src/tracker-core/tracker-access.decorator';
import { Role } from '../src/tracker-core/tracker-core.enums';
import { TrackerCoreModule } from '../src/tracker-core/tracker-core.module';
import { Tracker } from '../src/tracker-core/tracker.entity';
import { TrackerService } from '../src/tracker-core/tracker.service';
import { startSession } from './support/start-session';
import { createTestApp, truncateTables } from './support/test-app';

const NOT_FOUND = { error: 'not_found' };
const NO_PERMISSION = { error: 'no_permission' };
const NOT_LOGGED_IN = { error: 'not_logged_in' };
const REQUIRED = ['This field is required.'];

/** Counts the calls that came through the access check. */
let handledCalls = 0;

/** One endpoint per method, like a tracker module will have them. */
@TrackerAccess(TrackerType.APPLICATION)
@Controller('trackers/:trackerId/test-entries')
class TestEntriesController {
  @Get()
  read(@CurrentTracker() tracker: Tracker, @CurrentUser() user: User) {
    return this.answer(tracker, user);
  }

  @Post()
  @HttpCode(200)
  add(@CurrentTracker() tracker: Tracker, @CurrentUser() user: User) {
    return this.answer(tracker, user);
  }

  @Put()
  replace(@CurrentTracker() tracker: Tracker, @CurrentUser() user: User) {
    return this.answer(tracker, user);
  }

  @Patch()
  change(@CurrentTracker() tracker: Tracker, @CurrentUser() user: User) {
    return this.answer(tracker, user);
  }

  @Delete()
  remove(@CurrentTracker() tracker: Tracker, @CurrentUser() user: User) {
    return this.answer(tracker, user);
  }

  private answer(tracker: Tracker, user: User) {
    handledCalls += 1;
    return {
      id: tracker.id,
      role: tracker.getRole(user),
      isApplicationTracker: tracker instanceof ApplicationTracker,
    };
  }
}

@TrackerAccess(TrackerType.CHORES)
@Controller('trackers/:trackerId/test-chores')
class TestChoresController {
  @Get()
  read(@CurrentTracker() tracker: Tracker) {
    handledCalls += 1;
    return { id: tracker.id };
  }
}

@Controller('trackers/:trackerId/test-unchecked')
class TestUncheckedController {
  @Get()
  read(@CurrentTracker() tracker: Tracker) {
    handledCalls += 1;
    return { id: tracker.id };
  }
}

@Module({
  imports: [TrackerCoreModule],
  controllers: [
    TestEntriesController,
    TestChoresController,
    TestUncheckedController,
  ],
})
class TestTrackerModule {}

describe('Tracker endpoints (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let anna: User;
  let ben: User;
  let admin: Administrator;

  beforeAll(async () => {
    app = await createTestApp({ modules: [TestTrackerModule] });
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateTables(app);
    handledCalls = 0;
    anna = await dataSource.getRepository(User).save(newAccount('anna'));
    ben = await dataSource.getRepository(User).save(newAccount('ben'));
    admin = await dataSource
      .getRepository(Administrator)
      .save(newAccount('admin'));
  });

  afterAll(async () => {
    await app?.close();
  });

  function newAccount(username: string) {
    return {
      username,
      email: `${username}@example.com`,
      passwordHash: 'hash',
    };
  }

  type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

  /** Sends a request to /api/trackers as this account, or without a login. */
  async function send(
    method: Method,
    path: string,
    account?: Account,
    body?: object,
  ) {
    const call = request(app.getHttpServer())[method](`/api/trackers${path}`);
    if (account) {
      call.set('Cookie', await startSession(app, account));
    }
    return body ? call.send(body) : call;
  }

  function createTracker(owner: User, name = 'Job hunt'): Promise<Tracker> {
    return app
      .get(TrackerService)
      .createTracker(owner, TrackerType.APPLICATION, name);
  }

  async function addMember(
    tracker: Tracker,
    user: User,
    role: Role,
  ): Promise<void> {
    await dataSource
      .getRepository(Membership)
      .insert({ trackerId: tracker.id, userId: user.id, role });
  }

  /** A tracker of Anna in which Ben has this role. */
  async function trackerWithBenAs(role: Role): Promise<Tracker> {
    if (role === Role.OWNER) {
      return createTracker(ben);
    }
    const tracker = await createTracker(anna);
    await addMember(tracker, ben, role);
    return tracker;
  }

  async function expectNoTrackers(): Promise<void> {
    await expect(dataSource.getRepository(Tracker).count()).resolves.toBe(0);
    await expect(dataSource.getRepository(Membership).count()).resolves.toBe(0);
  }

  describe('POST /api/trackers', () => {
    const body = { type: 'APPLICATION', name: 'Job hunt' };

    it('creates the tracker and makes the User its Owner', async () => {
      const response = await send('post', '', anna, body);

      expect(response.status).toBe(201);
      expect(response.body).toEqual({
        id: 1,
        name: 'Job hunt',
        type: 'APPLICATION',
        role: 'OWNER',
      });
      await expect(
        dataSource.getRepository(Membership).find(),
      ).resolves.toEqual([{ trackerId: 1, userId: anna.id, role: Role.OWNER }]);
    });

    it('removes the spaces around the name and saves 60 characters', async () => {
      const name = '😀'.repeat(60);

      const response = await send('post', '', anna, {
        ...body,
        name: `  ${name} `,
      });

      expect(response.status).toBe(201);
      expect(response.body).toMatchObject({ name });
      const tracker = await dataSource
        .getRepository(Tracker)
        .findOneByOrFail({ id: 1 });
      expect(tracker.name).toBe(name);
    });

    it('creates two trackers with the same name', async () => {
      const first = await send('post', '', anna, body);
      const second = await send('post', '', anna, body);

      expect([first.status, second.status]).toEqual([201, 201]);
      const list = await send('get', '', anna);
      expect(list.body).toEqual({ trackers: [first.body, second.body] });
      expect(second.body).toEqual({ ...first.body, id: 2 });
    });

    it.each([
      ['no body', undefined, { type: REQUIRED, name: REQUIRED }],
      ['an empty name', { ...body, name: '' }, { name: REQUIRED }],
      ['only spaces as name', { ...body, name: '   ' }, { name: REQUIRED }],
      [
        'a name of 61 characters',
        { ...body, name: 'a'.repeat(61) },
        { name: ['Use at most 60 characters.'] },
      ],
      [
        'an unknown type',
        { ...body, type: 'GARDEN' },
        { type: ['Choose a value from the list.'] },
      ],
      [
        'a type that no module registered',
        { ...body, type: 'CHORES' },
        { type: ['Choose a value from the list.'] },
      ],
    ])('refuses %s and creates nothing', async (_, input, errors) => {
      const response = await send('post', '', anna, input);

      expect(response.status).toBe(400);
      expect(response.body).toEqual({ errors });
      await expectNoTrackers();
    });

    it.each([
      ['right', body],
      ['wrong', {}],
    ])('refuses an Administrator with %s input', async (_, input) => {
      const response = await send('post', '', admin, input);

      expect(response.status).toBe(403);
      expect(response.body).toEqual(NO_PERMISSION);
      await expectNoTrackers();
    });

    it('needs a login', async () => {
      const response = await send('post', '', undefined, body);

      expect(response.status).toBe(401);
      expect(response.body).toEqual(NOT_LOGGED_IN);
      await expectNoTrackers();
    });

    it('answers session_expired after the time-out', async () => {
      const cookie = await startSession(app, anna);
      await dataSource.query(
        "UPDATE session SET last_active_at = now() - interval '31 minutes'",
      );

      const response = await request(app.getHttpServer())
        .post('/api/trackers')
        .set('Cookie', cookie)
        .send(body);

      expect(response.status).toBe(401);
      expect(response.body).toEqual({ error: 'session_expired' });
      await expectNoTrackers();
    });
  });

  describe('GET /api/trackers', () => {
    it('lists the own trackers with the own role, oldest first', async () => {
      const first = await createTracker(anna, 'B');
      const shared = await createTracker(ben, 'Of Ben');
      await createTracker(ben, 'Secret');
      await addMember(shared, anna, Role.VIEWER);
      const last = await createTracker(anna, 'A');

      const response = await send('get', '', anna);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        trackers: [
          { id: first.id, name: 'B', type: 'APPLICATION', role: 'OWNER' },
          {
            id: shared.id,
            name: 'Of Ben',
            type: 'APPLICATION',
            role: 'VIEWER',
          },
          { id: last.id, name: 'A', type: 'APPLICATION', role: 'OWNER' },
        ],
      });
    });

    it('answers an empty list to a User without trackers', async () => {
      await createTracker(ben);

      const response = await send('get', '', anna);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ trackers: [] });
    });

    it('refuses an Administrator', async () => {
      const response = await send('get', '', admin);

      expect(response.status).toBe(403);
      expect(response.body).toEqual(NO_PERMISSION);
    });

    it('needs a login', async () => {
      const response = await send('get', '');

      expect(response.status).toBe(401);
      expect(response.body).toEqual(NOT_LOGGED_IN);
    });
  });

  describe('GET /api/trackers/:trackerId', () => {
    it.each(Object.values(Role))('answers a member %s', async (role) => {
      const tracker = await trackerWithBenAs(role);

      const response = await send('get', `/${tracker.id}`, ben);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: tracker.id,
        name: 'Job hunt',
        type: 'APPLICATION',
        role,
      });
    });

    it('answers not_found to a User who is no member', async () => {
      const tracker = await createTracker(anna);

      const response = await send('get', `/${tracker.id}`, ben);

      expect(response.status).toBe(404);
      expect(response.body).toEqual(NOT_FOUND);
    });

    it('answers not_found to an Administrator', async () => {
      const tracker = await createTracker(anna);

      const response = await send('get', `/${tracker.id}`, admin);

      expect(response.status).toBe(404);
      expect(response.body).toEqual(NOT_FOUND);
    });

    it.each(['999', 'abc', '0', '-1', '1.0', '2147483648', '9'.repeat(30)])(
      'answers not_found for the id %s',
      async (id) => {
        await createTracker(anna);

        const response = await send('get', `/${id}`, anna);

        expect(response.status).toBe(404);
        expect(response.body).toEqual(NOT_FOUND);
      },
    );

    it('refuses a removed member with the next request', async () => {
      const tracker = await trackerWithBenAs(Role.EDITOR);
      const cookie = await startSession(app, ben);
      const open = () =>
        request(app.getHttpServer())
          .get(`/api/trackers/${tracker.id}`)
          .set('Cookie', cookie);
      await open().expect(200);

      await dataSource.getRepository(Membership).delete({ userId: ben.id });

      const response = await open().expect(404);
      expect(response.body).toEqual(NOT_FOUND);
    });

    it('needs a login', async () => {
      const tracker = await createTracker(anna);

      const response = await send('get', `/${tracker.id}`);

      expect(response.status).toBe(401);
      expect(response.body).toEqual(NOT_LOGGED_IN);
    });
  });

  describe('@TrackerAccess', () => {
    const changes: Method[] = ['post', 'put', 'patch', 'delete'];
    const methods: Method[] = ['get', ...changes];

    it.each([
      ...methods.map((method) => [method, Role.OWNER] as const),
      ...methods.map((method) => [method, Role.EDITOR] as const),
      ['get', Role.VIEWER] as const,
    ])('lets %s through for the role %s', async (method, role) => {
      const tracker = await trackerWithBenAs(role);

      const response = await send(method, `/${tracker.id}/test-entries`, ben);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({
        id: tracker.id,
        role,
        isApplicationTracker: true,
      });
    });

    it.each(changes)('refuses %s for a Viewer', async (method) => {
      const tracker = await trackerWithBenAs(Role.VIEWER);

      const response = await send(method, `/${tracker.id}/test-entries`, ben);

      expect(response.status).toBe(403);
      expect(response.body).toEqual(NO_PERMISSION);
      expect(handledCalls).toBe(0);
    });

    it.each(methods)('refuses %s for everybody else', async (method) => {
      const tracker = await createTracker(anna);
      const path = `/${tracker.id}/test-entries`;

      const noMember = await send(method, path, ben);
      const administrator = await send(method, path, admin);
      const noLogin = await send(method, path);

      expect([noMember.status, noMember.body]).toEqual([404, NOT_FOUND]);
      expect([administrator.status, administrator.body]).toEqual([
        404,
        NOT_FOUND,
      ]);
      expect([noLogin.status, noLogin.body]).toEqual([401, NOT_LOGGED_IN]);
      expect(handledCalls).toBe(0);
    });

    it('uses a changed role with the next request', async () => {
      const tracker = await trackerWithBenAs(Role.EDITOR);
      const path = `/${tracker.id}/test-entries`;
      expect((await send('post', path, ben)).status).toBe(200);

      await dataSource
        .getRepository(Membership)
        .update({ userId: ben.id }, { role: Role.VIEWER });

      expect((await send('post', path, ben)).status).toBe(403);
    });

    it('does not find a tracker of another type', async () => {
      const tracker = await createTracker(anna);

      const response = await send('get', `/${tracker.id}/test-chores`, anna);

      expect(response.status).toBe(404);
      expect(response.body).toEqual(NOT_FOUND);
      expect(handledCalls).toBe(0);
    });
  });

  it('@CurrentTracker() throws without @TrackerAccess', async () => {
    const logged = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    const tracker = await createTracker(anna);

    const response = await send('get', `/${tracker.id}/test-unchecked`, anna);

    expect(response.status).toBe(500);
    expect(handledCalls).toBe(0);
    expect(String(logged.mock.calls[0]?.[0])).toContain('@TrackerAccess()');
    logged.mockRestore();
  });
});
