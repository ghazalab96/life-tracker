import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Account } from '../src/account/account.entity';
import { AuthService } from '../src/account/auth.service';
import { hashPassword } from '../src/account/password-hasher';
import { Session } from '../src/account/session.entity';
import { User } from '../src/account/user.entity';
import type { FakeEmailService } from './support/fake-email.service';
import {
  createTestApp,
  getFakeEmailService,
  truncateTables,
} from './support/test-app';

const PASSWORD = 'secret123';
const LOGIN = '/api/auth/login';
const REGISTER = '/api/auth/register';
const NEW_LINK = '/api/auth/verification-email';
const RESET_LINK = '/api/auth/password-reset-email';

const annaLogin = { nameOrEmail: 'anna_k', password: PASSWORD };

describe('Rate limits (e2e)', () => {
  let app: NestExpressApplication<App>;
  let dataSource: DataSource;
  let emails: FakeEmailService;
  let passwordHash: string;
  let testNumber = 0;
  /** Each test has its own address, so it starts with empty counters. */
  let ip: string;

  beforeAll(async () => {
    app = await createTestApp({ rateLimits: true });
    dataSource = app.get(DataSource);
    emails = getFakeEmailService(app);
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(async () => {
    // One proxy, so that a test can choose its address with X-Forwarded-For.
    app.set('trust proxy', 1);
    testNumber += 1;
    ip = `192.0.2.${testNumber}`;
    await truncateTables(app);
    emails.reset();
    await saveUser('anna_k', true);
    await saveUser('ben', false);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  function saveUser(username: string, emailVerified: boolean): Promise<User> {
    const users = dataSource.getRepository(User);
    return users.save(
      users.create({
        username,
        email: `${username}@example.com`,
        passwordHash,
        emailVerified,
      }),
    );
  }

  function post(path: string, body: object, from = ip) {
    return request(app.getHttpServer())
      .post(path)
      .set('X-Forwarded-For', from)
      .send(body);
  }

  /** Sends requests that are refused with 400, which also count. */
  async function sendInvalid(
    path: string,
    count: number,
    from = ip,
  ): Promise<void> {
    for (let i = 0; i < count; i += 1) {
      await post(path, {}, from).expect(400);
    }
  }

  function registration(username: string) {
    return {
      username,
      email: `${username}@example.com`,
      password: PASSWORD,
      passwordConfirmation: PASSWORD,
    };
  }

  function expectTooMany(response: request.Response): void {
    expect(response.status).toBe(429);
    expect(response.body).toEqual({ error: 'too_many_attempts' });
    const seconds = Number(response.get('Retry-After'));
    expect(seconds).toBeGreaterThan(0);
    expect(seconds).toBeLessThanOrEqual(60);
  }

  /** Lets the time of the counters pass without waiting. */
  function passSeconds(seconds: number): void {
    const now = Date.now.bind(Date);
    jest.spyOn(Date, 'now').mockImplementation(() => now() + seconds * 1000);
  }

  it('refuses the 11th login, also with the right password', async () => {
    for (let i = 0; i < 5; i += 1) {
      await post(LOGIN, annaLogin).expect(200);
      await post(LOGIN, { ...annaLogin, password: 'wrong' }).expect(401);
    }
    const sessions = dataSource.getRepository(Session);
    const before = await sessions.count();

    const response = await post(LOGIN, annaLogin);

    expectTooMany(response);
    expect(response.get('Set-Cookie')).toBeUndefined();
    await expect(sessions.count()).resolves.toBe(before);
  });

  it('refuses the 6th registration and creates no account', async () => {
    for (let i = 1; i <= 5; i += 1) {
      await post(REGISTER, registration(`user${i}`)).expect(201);
    }
    const accounts = dataSource.getRepository(Account);
    const before = await accounts.count();
    emails.reset();

    expectTooMany(await post(REGISTER, registration('user6')));

    await expect(accounts.count()).resolves.toBe(before);
    expect(emails.attempts).toBe(0);
  });

  it('refuses the 6th request for a new link and sends no email', async () => {
    for (let i = 0; i < 5; i += 1) {
      await post(NEW_LINK, { email: 'ben@example.com' }).expect(202);
    }
    expect(emails.sent).toHaveLength(5);

    expectTooMany(await post(NEW_LINK, { email: 'ben@example.com' }));

    expect(emails.attempts).toBe(5);
  });

  it.each([
    ['the email of an account', 'anna_k@example.com', 5],
    ['an unknown email', 'nobody@example.com', 0],
  ])(
    'refuses the 6th request for a new password for %s',
    async (_name, email, sent) => {
      const method = jest.spyOn(app.get(AuthService), 'requestPasswordReset');
      for (let i = 0; i < 5; i += 1) {
        await post(RESET_LINK, { email }).expect(202);
      }

      expectTooMany(await post(RESET_LINK, { email }));

      // The endpoint does not wait for the method, so the test does.
      await Promise.all(method.mock.results.map(({ value }) => value));
      expect(method).toHaveBeenCalledTimes(5);
      expect(emails.attempts).toBe(sent);
      await post(LOGIN, annaLogin).expect(200);
    },
  );

  it('counts each endpoint on its own', async () => {
    await sendInvalid(REGISTER, 5);
    expectTooMany(await post(REGISTER, registration('user1')));

    await post(LOGIN, annaLogin).expect(200);
    await sendInvalid(NEW_LINK, 5);
    expectTooMany(await post(NEW_LINK, { email: 'ben@example.com' }));
    await sendInvalid(RESET_LINK, 5);
    expectTooMany(await post(RESET_LINK, { email: 'ben@example.com' }));
    await post(LOGIN, annaLogin).expect(200);
  });

  it('has no limit for the other endpoints', async () => {
    for (let i = 0; i < 12; i += 1) {
      await post('/api/auth/verify-email', { token: 'unknown' }).expect(400);
    }
  });

  it('counts each IP address on its own', async () => {
    await sendInvalid(LOGIN, 10);
    expectTooMany(await post(LOGIN, annaLogin));

    await post(LOGIN, annaLogin, '198.51.100.1').expect(200);
  });

  it('counts the IPv6 addresses of one /64 network together', async () => {
    await sendInvalid(LOGIN, 10, '2001:db8:0:1::1');

    expectTooMany(await post(LOGIN, annaLogin, '2001:db8:0:1::2'));
    await post(LOGIN, annaLogin, '2001:db8:0:2::1').expect(200);
  });

  it('does not believe an invented address without a proxy', async () => {
    app.set('trust proxy', false);
    for (let i = 1; i <= 10; i += 1) {
      await sendInvalid(LOGIN, 1, `203.0.113.${i}`);
    }

    expectTooMany(await post(LOGIN, annaLogin, '203.0.113.11'));
  });

  it.each([
    ['login', LOGIN, 10, annaLogin, 200],
    ['registration', REGISTER, 5, registration('user1'), 201],
    ['new link', NEW_LINK, 5, { email: 'ben@example.com' }, 202],
    // No email address, so nothing still runs when the test ends.
    ['link for a new password', RESET_LINK, 5, { email: 'nobody' }, 202],
  ])(
    'accepts a %s again after the minute',
    async (_name, path, limit, body, status) => {
      await sendInvalid(path, limit);
      expectTooMany(await post(path, body));

      passSeconds(55);
      expectTooMany(await post(path, body));

      jest.restoreAllMocks();
      passSeconds(61);
      await post(path, body).expect(status);
    },
  );
});
