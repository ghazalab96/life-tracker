import { SessionService } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import type { Account } from '../src/account/account.entity';
import { Administrator } from '../src/account/administrator.entity';
import { Session } from '../src/account/session.entity';
import { User } from '../src/account/user.entity';
import { createTestApp, truncateTables } from './support/test-app';

const MINUTE_MS = 60 * 1000;

describe('Sessions (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let anna: User;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateTables(app);
    const users = dataSource.getRepository(User);
    anna = await users.save(
      users.create({
        username: 'Anna_K',
        email: 'anna@example.com',
        passwordHash: 'hash',
        emailVerified: true,
      }),
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  /** Starts a session without a login and returns the `Cookie` header. */
  async function startSession(account: Account): Promise<string> {
    const { cookie } = await app.get(SessionService).create(String(account.id));
    return cookie.split(';')[0];
  }

  function getSession(cookie?: string) {
    const get = request(app.getHttpServer()).get('/api/auth/session');
    return cookie ? get.set('Cookie', cookie) : get;
  }

  /** Moves the last request of the only session into the past. */
  async function setLastActive(minutesAgo: number): Promise<void> {
    await dataSource.query('UPDATE session SET last_active_at = $1', [
      new Date(Date.now() - minutesAgo * MINUTE_MS),
    ]);
  }

  async function expectActiveNow(): Promise<void> {
    const session = await dataSource
      .getRepository(Session)
      .findOneByOrFail({ accountId: anna.id });
    const age = Date.now() - session.lastActiveAt.getTime();
    expect(age).toBeGreaterThanOrEqual(0);
    expect(age).toBeLessThan(MINUTE_MS);
  }

  /** The answer is `session_expired` and clears the cookie. */
  async function expectExpired(cookie: string): Promise<void> {
    const response = await getSession(cookie).expect(401);

    expect(response.body).toEqual({ error: 'session_expired' });
    const name = cookie.split('=')[0];
    const cleared = response.get('Set-Cookie') ?? [];
    expect(cleared).toHaveLength(1);
    expect(cleared[0]).toMatch(new RegExp(`^${name}=;`));
    expect(cleared[0]).toContain('Path=/');
    expect(cleared[0]).toContain('Expires=Thu, 01 Jan 1970');
  }

  describe('GET /api/auth/session', () => {
    it('returns only the username and role of a User', async () => {
      const cookie = await startSession(anna);

      const response = await getSession(cookie).expect(200);

      expect(response.body).toEqual({ username: 'Anna_K', role: 'USER' });
    });

    it('returns the role of an Administrator', async () => {
      const administrators = dataSource.getRepository(Administrator);
      const admin = await administrators.save(
        administrators.create({
          username: 'admin',
          email: 'admin@example.com',
          passwordHash: 'hash',
        }),
      );

      const response = await getSession(await startSession(admin)).expect(200);

      expect(response.body).toEqual({
        username: 'admin',
        role: 'ADMINISTRATOR',
      });
    });

    it('answers not_logged_in without a cookie', async () => {
      const response = await getSession().expect(401);

      expect(response.body).toEqual({ error: 'not_logged_in' });
      expect(response.get('Set-Cookie')).toBeUndefined();
    });

    it('ignores cookies of other apps', async () => {
      const response = await getSession('other=1; mysid=2').expect(401);

      expect(response.body).toEqual({ error: 'not_logged_in' });
    });

    it.each([
      ['in the right format', 'A'.repeat(43)],
      ['in a wrong format', 'invented'],
    ])('answers session_expired to an invented secret %s', async (_, value) => {
      const [name] = (await startSession(anna)).split('=');

      await expectExpired(`${name}=${value}`);
    });

    it('logs a deleted account out at once', async () => {
      const cookie = await startSession(anna);
      await dataSource.getRepository(User).delete(anna.id);

      await expectExpired(cookie);
    });

    it('stores only a hash of the secret', async () => {
      const secret = (await startSession(anna)).split('=')[1];

      const rows = await dataSource.query('SELECT * FROM session');

      expect(rows).toHaveLength(1);
      expect(JSON.stringify(rows)).not.toContain(secret);
    });
  });

  describe('30 minutes without activity', () => {
    it('keeps the login after 29 minutes and restarts the time', async () => {
      const cookie = await startSession(anna);
      await setLastActive(29);

      await getSession(cookie).expect(200);

      await expectActiveNow();
    });

    it('ends the login after 31 minutes', async () => {
      const cookie = await startSession(anna);
      await setLastActive(31);

      await expectExpired(cookie);
    });

    it('does not restart the time of a login that has ended', async () => {
      const cookie = await startSession(anna);
      await setLastActive(31);

      await request(app.getHttpServer())
        .get('/api')
        .set('Cookie', cookie)
        .expect(200);

      await expectExpired(cookie);
    });

    it('restarts the time with a request to GET /api', async () => {
      const cookie = await startSession(anna);
      await setLastActive(20);

      await request(app.getHttpServer())
        .get('/api')
        .set('Cookie', cookie)
        .expect(200);

      await expectActiveNow();
    });

    it('restarts the time when the person asks for a new link', async () => {
      const cookie = await startSession(anna);
      await setLastActive(20);

      await request(app.getHttpServer())
        .post('/api/auth/verification-email')
        .set('Cookie', cookie)
        .send({ email: 'anna@example.com' })
        .expect(202);

      await expectActiveNow();
    });
  });
});
