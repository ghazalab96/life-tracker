import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import { TrackerType } from '../src/account/account.enums';
import { User } from '../src/account/user.entity';
import { ApplicationTracker } from '../src/application-tracker/application-tracker.entity';
import { Membership } from '../src/tracker-core/membership.entity';
import { Role } from '../src/tracker-core/tracker-core.enums';
import { Tracker } from '../src/tracker-core/tracker.entity';
import { TrackerService } from '../src/tracker-core/tracker.service';
import { createTestApp, truncateTables } from './support/test-app';

const UNIQUE_VIOLATION = '23505';
const CHECK_VIOLATION = '23514';
const FOREIGN_KEY_VIOLATION = '23503';

describe('Trackers (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let anna: User;
  let ben: User;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateTables(app);
    anna = await saveUser('anna');
    ben = await saveUser('ben');
  });

  afterAll(async () => {
    await app?.close();
  });

  function saveUser(username: string): Promise<User> {
    const users = dataSource.getRepository(User);
    return users.save(
      users.create({
        username,
        email: `${username}@example.com`,
        passwordHash: 'hash',
      }),
    );
  }

  async function expectRefused(
    query: Promise<unknown>,
    expected: { code: string; constraint?: string },
  ): Promise<void> {
    const error: unknown = await query.then(
      () => undefined,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(QueryFailedError);
    expect((error as QueryFailedError).driverError).toMatchObject(expected);
  }

  describe('tables', () => {
    function saveTracker(name: string): Promise<ApplicationTracker> {
      const trackers = dataSource.getRepository(ApplicationTracker);
      return trackers.save(trackers.create({ name }));
    }

    function addMembership(
      tracker: Tracker,
      user: User,
      role: string,
    ): Promise<unknown> {
      return dataSource.query(
        'INSERT INTO membership (tracker_id, user_id, role) VALUES ($1, $2, $3)',
        [tracker.id, user.id, role],
      );
    }

    it('reads a saved ApplicationTracker back as this class', async () => {
      const { id } = await saveTracker('Job hunt');

      const tracker = await dataSource
        .getRepository(Tracker)
        .findOneByOrFail({ id });

      expect(tracker).toBeInstanceOf(ApplicationTracker);
      expect(tracker).toEqual({
        id: 1,
        name: 'Job hunt',
        createdAt: expect.any(Date),
      });
      await expect(
        dataSource.query('SELECT type FROM tracker'),
      ).resolves.toEqual([{ type: 'APPLICATION' }]);
    });

    it('refuses two memberships of one person in one tracker', async () => {
      const tracker = await saveTracker('Job hunt');
      await addMembership(tracker, anna, 'OWNER');

      await expectRefused(addMembership(tracker, anna, 'VIEWER'), {
        code: UNIQUE_VIOLATION,
      });
    });

    it('accepts every known role and refuses an unknown one', async () => {
      const tracker = await saveTracker('Job hunt');
      const carla = await saveUser('carla');
      const dora = await saveUser('dora');
      await addMembership(tracker, anna, 'OWNER');
      await addMembership(tracker, ben, 'EDITOR');
      await addMembership(tracker, carla, 'VIEWER');

      await expectRefused(addMembership(tracker, dora, 'ADMIN'), {
        code: CHECK_VIOLATION,
        constraint: 'CHK_membership_role',
      });
    });

    it('deletes the memberships together with their tracker', async () => {
      const first = await saveTracker('First');
      const second = await saveTracker('Second');
      await addMembership(first, anna, 'OWNER');
      await addMembership(first, ben, 'VIEWER');
      await addMembership(second, ben, 'OWNER');

      await dataSource.getRepository(Tracker).delete(first.id);

      const left = await dataSource.getRepository(Membership).find();
      expect(left).toEqual([
        { trackerId: second.id, userId: ben.id, role: Role.OWNER },
      ]);
    });

    it('deletes the memberships together with their User', async () => {
      const tracker = await saveTracker('Job hunt');
      await addMembership(tracker, anna, 'OWNER');
      await addMembership(tracker, ben, 'VIEWER');

      await dataSource.getRepository(User).delete(ben.id);

      const left = await dataSource.getRepository(Membership).find();
      expect(left.map((membership) => membership.userId)).toEqual([anna.id]);
    });
  });

  describe('TrackerService', () => {
    let trackerService: TrackerService;

    beforeAll(() => {
      trackerService = app.get(TrackerService);
    });

    function createTracker(owner: User, name: string): Promise<Tracker> {
      return trackerService.createTracker(owner, TrackerType.APPLICATION, name);
    }

    it('makes the creator the only member and the Owner', async () => {
      const tracker = await createTracker(anna, 'Job hunt');

      expect(tracker).toBeInstanceOf(ApplicationTracker);
      expect(tracker).toMatchObject({ id: 1, name: 'Job hunt' });
      expect(tracker.getRole(anna)).toBe(Role.OWNER);
      await expect(
        dataSource.getRepository(Membership).find(),
      ).resolves.toEqual([
        { trackerId: tracker.id, userId: anna.id, role: Role.OWNER },
      ]);
    });

    it('keeps no tracker if the membership cannot be saved', async () => {
      // The account is gone, so the foreign key refuses the membership.
      await dataSource.getRepository(User).delete(anna.id);

      await expectRefused(createTracker(anna, 'Job hunt'), {
        code: FOREIGN_KEY_VIOLATION,
      });

      await expect(dataSource.getRepository(Tracker).count()).resolves.toBe(0);
    });

    it('creates nothing for a type that no module registered', async () => {
      await expect(
        trackerService.createTracker(anna, TrackerType.CHORES, 'Home'),
      ).rejects.toThrow('CHORES');

      await expect(dataSource.getRepository(Tracker).count()).resolves.toBe(0);
    });

    it('lists only the own trackers, oldest first', async () => {
      const first = await createTracker(anna, 'B');
      await createTracker(ben, 'Of Ben');
      const second = await createTracker(anna, 'A');
      const oldest = await createTracker(anna, 'C');
      await dataSource.query(
        "UPDATE tracker SET created_at = now() - interval '1 day' WHERE id = $1",
        [oldest.id],
      );

      const trackers = await trackerService.getTrackers(anna);

      expect(trackers.map((tracker) => tracker.id)).toEqual([
        oldest.id,
        first.id,
        second.id,
      ]);
      expect(trackers[0]).toBeInstanceOf(ApplicationTracker);
    });

    it('lists a tracker of another User with the own role', async () => {
      const shared = await createTracker(ben, 'Of Ben');
      await dataSource.getRepository(Membership).insert({
        trackerId: shared.id,
        userId: anna.id,
        role: Role.VIEWER,
      });

      const trackers = await trackerService.getTrackers(anna);

      expect(trackers.map((tracker) => tracker.id)).toEqual([shared.id]);
      expect(trackers[0].getRole(anna)).toBe(Role.VIEWER);
    });

    it('lists nothing for a User without trackers', async () => {
      await createTracker(ben, 'Of Ben');

      await expect(trackerService.getTrackers(anna)).resolves.toEqual([]);
    });
  });

  it('tracker-core imports nothing from application-tracker', () => {
    const folder = join(__dirname, '../src/tracker-core');
    const files = readdirSync(folder, {
      recursive: true,
      encoding: 'utf8',
    }).filter((file) => file.endsWith('.ts'));

    expect(files).toContain('tracker-core.module.ts');
    const importing = files.filter((file) =>
      /['"][^'"]*application-tracker/.test(
        readFileSync(join(folder, file), 'utf8'),
      ),
    );
    expect(importing).toEqual([]);
  });
});
