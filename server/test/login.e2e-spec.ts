import crypto from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Administrator } from '../src/account/administrator.entity';
import { AuthService } from '../src/account/auth.service';
import { LoginRefusedError } from '../src/account/login-refused.error';
import { hashPassword } from '../src/account/password-hasher';
import { Session } from '../src/account/session.entity';
import { User } from '../src/account/user.entity';
import { loadEnv } from '../src/config/env';
import { createTestApp, truncateTables } from './support/test-app';

const PASSWORD = 'secret123';
const WRONG_PASSWORD = 'Secret123';
const REQUIRED = ['This field is required.'];

describe('Login (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let authService: AuthService;
  let passwordHash: string;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    authService = app.get(AuthService);
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(async () => {
    await truncateTables(app);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  function saveAnna(fields: Partial<User> = {}): Promise<User> {
    const users = dataSource.getRepository(User);
    return users.save(
      users.create({
        username: 'Anna_K',
        email: 'anna@example.com',
        passwordHash,
        emailVerified: true,
        ...fields,
      }),
    );
  }

  function saveAdministrator(
    fields: Partial<Administrator> = {},
  ): Promise<Administrator> {
    const administrators = dataSource.getRepository(Administrator);
    return administrators.save(
      administrators.create({
        username: 'admin',
        email: 'admin@example.com',
        passwordHash,
        ...fields,
      }),
    );
  }

  function readSessions(): Promise<Session[]> {
    return dataSource.getRepository(Session).find();
  }

  describe('AuthService.login', () => {
    async function expectRefused(
      nameOrEmail: string,
      password: string,
      code: string,
    ): Promise<void> {
      const error: unknown = await authService
        .login(nameOrEmail, password)
        .catch((reason: unknown) => reason);

      expect(error).toBeInstanceOf(LoginRefusedError);
      expect(error).toMatchObject({ code });
      await expect(readSessions()).resolves.toEqual([]);
    }

    it.each(['Anna_K', 'aNNA_k', ' anna_k ', ' Anna@Example.com '])(
      'logs in with "%s" and starts a session',
      async (nameOrEmail) => {
        await saveAnna({ username: 'ben', email: 'ben@example.com' });
        const anna = await saveAnna();

        const account = await authService.login(nameOrEmail, PASSWORD);

        expect(account).toBeInstanceOf(User);
        expect(account.id).toBe(anna.id);
        const sessions = await readSessions();
        expect(sessions.map((session) => session.accountId)).toEqual([anna.id]);
      },
    );

    it('logs in an Administrator', async () => {
      const admin = await saveAdministrator();

      const account = await authService.login('admin', PASSWORD);

      expect(account).toBeInstanceOf(Administrator);
      expect(account.id).toBe(admin.id);
    });

    it.each([WRONG_PASSWORD, ` ${PASSWORD}`, `${PASSWORD} `])(
      'refuses the wrong password "%s"',
      async (password) => {
        await saveAnna();

        await expectRefused('anna_k', password, 'wrong_credentials');
      },
    );

    // "_" and "%" would match other names in a LIKE.
    it.each([
      'nobody',
      'nobody@example.com',
      'anna%',
      'anna-k',
      'anna_k\0',
      'anna@example.com\0',
    ])('refuses the unknown name "%s" with the same code', async (name) => {
      await saveAnna();

      await expectRefused(name, PASSWORD, 'wrong_credentials');
    });

    it('checks one password with the same settings for an unknown name', async () => {
      await saveAnna();
      const scrypt = jest.spyOn(crypto, 'scrypt');
      const costs = () =>
        scrypt.mock.calls.map(([, , length, options]) => [length, options]);

      await expectRefused('anna_k', WRONG_PASSWORD, 'wrong_credentials');
      const known = costs();
      scrypt.mockClear();
      await expectRefused('nobody', WRONG_PASSWORD, 'wrong_credentials');

      expect(known).toHaveLength(1);
      expect(costs()).toEqual(known);
    });

    describe.each([
      ['a banned User', { banned: true }, 'account_banned'],
      [
        'a User with an unverified email',
        { emailVerified: false },
        'email_not_verified',
      ],
      [
        'a banned User with an unverified email',
        { banned: true, emailVerified: false },
        'account_banned',
      ],
    ])('%s', (_name, fields, code) => {
      it(`gets ${code} with the right password`, async () => {
        await saveAnna(fields);

        await expectRefused('anna_k', PASSWORD, code);
      });

      it('gets only wrong_credentials with a wrong password', async () => {
        await saveAnna(fields);

        await expectRefused('anna_k', WRONG_PASSWORD, 'wrong_credentials');
      });
    });

    it('refuses a banned Administrator', async () => {
      await saveAdministrator({ banned: true });

      await expectRefused('admin', PASSWORD, 'account_banned');
    });
  });

  describe('POST /api/auth/login', () => {
    function post(body?: object) {
      return request(app.getHttpServer()).post('/api/auth/login').send(body);
    }

    function login(nameOrEmail = 'anna_k', password = PASSWORD) {
      return post({ nameOrEmail, password });
    }

    /** The `Cookie` header that a browser sends after this answer. */
    function cookieOf(response: request.Response): string {
      const cookies = response.get('Set-Cookie') ?? [];
      expect(cookies).toHaveLength(1);
      return cookies[0].split(';')[0];
    }

    function getSession(cookie: string) {
      return request(app.getHttpServer())
        .get('/api/auth/session')
        .set('Cookie', cookie);
    }

    async function expectNotLoggedIn(
      response: request.Response,
    ): Promise<void> {
      expect(response.get('Set-Cookie')).toBeUndefined();
      await expect(readSessions()).resolves.toEqual([]);
    }

    it('answers only the username and role of a User', async () => {
      await saveAnna();

      const response = await login(' Anna@Example.com ').expect(200);

      expect(response.body).toEqual({ username: 'Anna_K', role: 'USER' });
    });

    it('answers the role of an Administrator', async () => {
      await saveAdministrator();

      const response = await login('admin').expect(200);

      expect(response.body).toEqual({
        username: 'admin',
        role: 'ADMINISTRATOR',
      });
    });

    it('sets a cookie that keeps the person logged in', async () => {
      await saveAnna();

      const response = await login().expect(200);

      const cookie = cookieOf(response);
      const [header] = response.get('Set-Cookie') ?? [];
      expect(header).toContain('; HttpOnly');
      expect(header).toContain('; SameSite=Lax');
      expect(header).toContain('; Path=/');
      const session = await getSession(cookie).expect(200);
      expect(session.body).toEqual({ username: 'Anna_K', role: 'USER' });
    });

    it('does not store the value of the cookie', async () => {
      await saveAnna();

      const secret = cookieOf(await login().expect(200)).split('=')[1];

      const rows = await dataSource.query('SELECT * FROM session');
      expect(rows).toHaveLength(1);
      expect(secret).toMatch(/^[\w-]{22,}$/);
      expect(JSON.stringify(rows)).not.toContain(secret);
    });

    it.each([
      ['no body', undefined, { nameOrEmail: REQUIRED, password: REQUIRED }],
      ['a list', [], { nameOrEmail: REQUIRED, password: REQUIRED }],
      [
        'an empty name',
        { nameOrEmail: ' ', password: PASSWORD },
        { nameOrEmail: REQUIRED },
      ],
      [
        'a password that is no string',
        { nameOrEmail: 'anna_k', password: 1 },
        { password: REQUIRED },
      ],
    ])('answers 400 for %s', async (_name, body, errors) => {
      await saveAnna();

      const response = await post(body).expect(400);

      expect(response.body).toEqual({ errors });
      await expectNotLoggedIn(response);
    });

    it.each([
      ['a wrong password', 'anna_k', WRONG_PASSWORD],
      ['an unknown username', 'nobody', PASSWORD],
      ['an unknown email', 'nobody@example.com', PASSWORD],
    ])('answers 401 for %s', async (_name, nameOrEmail, password) => {
      await saveAnna();

      const response = await login(nameOrEmail, password).expect(401);

      expect(response.body).toEqual({ error: 'wrong_credentials' });
      await expectNotLoggedIn(response);
    });

    it.each([
      ['a banned account', { banned: true }, 'account_banned'],
      ['an unverified email', { emailVerified: false }, 'email_not_verified'],
    ])('answers 403 for %s', async (_name, fields, error) => {
      await saveAnna(fields);

      const response = await login().expect(403);

      expect(response.body).toEqual({ error });
      await expectNotLoggedIn(response);
    });

    it('deletes the first session at a second login in the same browser', async () => {
      await saveAnna();
      const first = cookieOf(await login().expect(200));

      const second = cookieOf(await login().set('Cookie', first).expect(200));

      expect(second).not.toBe(first);
      await expect(readSessions()).resolves.toHaveLength(1);
      await getSession(first).expect(401);
      await getSession(second).expect(200);
    });

    it('keeps the login in another browser', async () => {
      await saveAnna();
      const first = cookieOf(await login().expect(200));
      const second = cookieOf(await login().expect(200));

      await getSession(first).expect(200);
      await getSession(second).expect(200);
    });

    it('refuses a login sent from another website', async () => {
      await saveAnna();

      const response = await login()
        .set('Origin', 'https://evil.example')
        .expect(403);

      await expectNotLoggedIn(response);
    });

    it('accepts a login sent from the address of the client', async () => {
      await saveAnna();

      await login()
        .set('Origin', new URL(loadEnv().APP_URL).origin)
        .expect(200);
    });
  });
});
