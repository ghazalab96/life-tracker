import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Administrator } from '../src/account/administrator.entity';
import { hashPassword } from '../src/account/password-hasher';
import { Session } from '../src/account/session.entity';
import { User } from '../src/account/user.entity';
import { createTestApp, truncateTables } from './support/test-app';

const PASSWORD = 'secret123';
const MINUTE_MS = 60 * 1000;

describe('Logout (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let passwordHash: string;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(async () => {
    await truncateTables(app);
    const users = dataSource.getRepository(User);
    await users.save(
      users.create({
        username: 'anna_k',
        email: 'anna@example.com',
        passwordHash,
        emailVerified: true,
      }),
    );
    const administrators = dataSource.getRepository(Administrator);
    await administrators.save(
      administrators.create({
        username: 'admin',
        email: 'admin@example.com',
        passwordHash,
      }),
    );
  });

  afterAll(async () => {
    await app?.close();
  });

  /** Logs in like a new browser and returns its `Cookie` header. */
  async function login(nameOrEmail: string): Promise<string> {
    const response = await request(app.getHttpServer())
      .post('/api/auth/login')
      .send({ nameOrEmail, password: PASSWORD })
      .expect(200);
    const [cookie] = response.get('Set-Cookie') ?? [];
    return cookie.split(';')[0];
  }

  function logout(cookie?: string) {
    const post = request(app.getHttpServer()).post('/api/auth/logout').send({});
    return cookie ? post.set('Cookie', cookie) : post;
  }

  function getSession(cookie: string) {
    return request(app.getHttpServer())
      .get('/api/auth/session')
      .set('Cookie', cookie);
  }

  function countSessions(): Promise<number> {
    return dataSource.getRepository(Session).count();
  }

  it.each([
    ['a User', 'anna_k'],
    ['an Administrator', 'admin'],
  ])('logs out %s', async (_name, username) => {
    const cookie = await login(username);
    await expect(countSessions()).resolves.toBe(1);

    const response = await logout(cookie).expect(200);

    expect(response.body).toEqual({});
    await expect(countSessions()).resolves.toBe(0);
    const cleared = response.get('Set-Cookie') ?? [];
    expect(cleared).toHaveLength(1);
    expect(cleared[0]).toMatch(new RegExp(`^${cookie.split('=')[0]}=;`));
    expect(cleared[0]).toContain('Max-Age=0');
    expect(cleared[0]).toContain('Path=/');
    await getSession(cookie).expect(401);
  });

  it('ends only one of two logins of the same account', async () => {
    const phone = await login('anna_k');
    const computer = await login('anna_k');

    await logout(phone).expect(200);

    await getSession(phone).expect(401);
    await getSession(computer).expect(200);
  });

  it('answers not_logged_in without a cookie and ends no session', async () => {
    await login('anna_k');

    const response = await logout().expect(401);

    expect(response.body).toEqual({ error: 'not_logged_in' });
    await expect(countSessions()).resolves.toBe(1);
  });

  it('answers session_expired after 31 minutes', async () => {
    const cookie = await login('anna_k');
    await dataSource.query('UPDATE session SET last_active_at = $1', [
      new Date(Date.now() - 31 * MINUTE_MS),
    ]);

    const response = await logout(cookie).expect(401);

    expect(response.body).toEqual({ error: 'session_expired' });
  });
});
