import { SessionService } from '@nestjs/authentication';
import { type INestApplication, Logger } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Account } from '../src/account/account.entity';
import { TokenType } from '../src/account/account.enums';
import { Administrator } from '../src/account/administrator.entity';
import { AuthService } from '../src/account/auth.service';
import { hashPassword } from '../src/account/password-hasher';
import { ResetRefusedError } from '../src/account/reset-refused.error';
import { Session } from '../src/account/session.entity';
import { Token } from '../src/account/token.entity';
import { User } from '../src/account/user.entity';
import { loadEnv } from '../src/config/env';
import type { FakeEmailService } from './support/fake-email.service';
import {
  createTestApp,
  getFakeEmailService,
  truncateTables,
} from './support/test-app';
import { tokenInEmail } from './support/token-in-email';

const EMAIL = 'anna@example.com';
const ADMIN_EMAIL = 'admin@example.com';
const PASSWORD = 'secret123';
const NEW_PASSWORD = 'newsecret1';
const HOUR_MS = 60 * 60 * 1000;

describe('Password reset (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let emails: FakeEmailService;
  let authService: AuthService;
  let passwordHash: string;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    emails = getFakeEmailService(app);
    authService = app.get(AuthService);
    passwordHash = await hashPassword(PASSWORD);
  });

  beforeEach(async () => {
    await truncateTables(app);
    emails.reset();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app?.close();
  });

  function post(path: string, body?: object) {
    return request(app.getHttpServer()).post(`/api/auth/${path}`).send(body);
  }

  function saveAnna(fields: Partial<User> = {}): Promise<User> {
    const users = dataSource.getRepository(User);
    return users.save(
      users.create({
        username: 'anna_k',
        email: EMAIL,
        passwordHash,
        emailVerified: true,
        ...fields,
      }),
    );
  }

  function saveAdministrator(): Promise<Administrator> {
    const administrators = dataSource.getRepository(Administrator);
    return administrators.save(
      administrators.create({
        username: 'admin',
        email: ADMIN_EMAIL,
        passwordHash,
      }),
    );
  }

  /** Asks for a link and returns the token from the email. */
  async function requestToken(email = EMAIL): Promise<string> {
    await authService.requestPasswordReset(email);
    return lastToken();
  }

  function lastToken(): string {
    return tokenInEmail(emails.sent[emails.sent.length - 1].body);
  }

  function readTokens(): Promise<Token[]> {
    return dataSource.getRepository(Token).find({ order: { id: 'ASC' } });
  }

  /** Makes all links older, so no test has to wait. */
  async function passMinutes(minutes: number): Promise<void> {
    await dataSource.query(
      'UPDATE token SET expires_at = expires_at - make_interval(mins => $1)',
      [minutes],
    );
  }

  /** Starts a session without a login and returns the `Cookie` header. */
  async function startSession(account: Account): Promise<string> {
    const { cookie } = await app.get(SessionService).create(String(account.id));
    return cookie.split(';')[0];
  }

  function getSession(cookie: string) {
    return request(app.getHttpServer())
      .get('/api/auth/session')
      .set('Cookie', cookie);
  }

  async function sessionOwners(): Promise<number[]> {
    const sessions = await dataSource.getRepository(Session).find();
    return sessions.map(({ accountId }) => accountId);
  }

  async function passwordWorks(
    password: string,
    email = EMAIL,
  ): Promise<boolean> {
    const account = await dataSource
      .getRepository(Account)
      .findOneByOrFail({ email });
    return account.checkPassword(password);
  }

  function readTables(): Promise<unknown[]> {
    return Promise.all(
      ['account', 'token', 'session'].map((table) =>
        dataSource.query(`SELECT * FROM ${table} ORDER BY id`),
      ),
    );
  }

  /** Registers anna and returns the token of the verification link. */
  async function verificationToken(): Promise<string> {
    await authService.register('anna_k', EMAIL, PASSWORD);
    return lastToken();
  }

  describe('AuthService.requestPasswordReset', () => {
    it('sends one email with a link', async () => {
      await saveAnna();

      const token = await requestToken();

      const appUrl = loadEnv().APP_URL.replace(/\/+$/, '');
      expect(emails.sent).toEqual([
        {
          to: EMAIL,
          subject: 'Set a new password for life tracker',
          body: `Hello anna_k,

someone asked for a new password for your account. To set one, open this link:
${appUrl}/reset-password?token=${token}

The link works once and for 60 minutes. If you did not ask for it, you can
ignore this email. Your password stays the same.
`,
        },
      ]);
    });

    it('sends a link to an Administrator', async () => {
      await saveAdministrator();

      await requestToken(ADMIN_EMAIL);

      expect(emails.sent.map(({ to }) => to)).toEqual([ADMIN_EMAIL]);
    });

    it('sends a link to an unverified email and does not verify it', async () => {
      const anna = await saveAnna({ emailVerified: false });

      await requestToken();

      expect(emails.sent.map(({ to }) => to)).toEqual([EMAIL]);
      await expect(
        dataSource.getRepository(User).findOneByOrFail({ id: anna.id }),
      ).resolves.toMatchObject({ emailVerified: false });
    });

    it('ignores case and spaces and sends to the stored address', async () => {
      await saveAnna();

      await requestToken(' Anna@Example.com ');

      expect(emails.sent.map(({ to }) => to)).toEqual([EMAIL]);
    });

    it.each([
      ['an unknown email', 'nobody@example.com'],
      ['the email of a banned account', 'banned@example.com'],
      ['no email address', 'anna.example.com'],
      ['a text that PostgreSQL refuses', 'anna@example.com\0'],
    ])('sends nothing for %s', async (_name, email) => {
      await saveAnna();
      await saveAnna({
        username: 'banned',
        email: 'banned@example.com',
        banned: true,
      });

      await expect(
        authService.requestPasswordReset(email),
      ).resolves.toBeUndefined();

      expect(emails.attempts).toBe(0);
      await expect(readTokens()).resolves.toEqual([]);
    });

    it('stores only a hash and a time 60 minutes from now', async () => {
      const anna = await saveAnna();
      const before = Date.now();

      const token = await requestToken();

      const after = Date.now();
      const rows = await readTokens();
      expect(rows).toHaveLength(1);
      expect(rows[0]).toMatchObject({
        accountId: anna.id,
        type: TokenType.RESET,
        used: false,
      });
      expect(rows[0].value).toMatch(/^[0-9a-f]{64}$/);
      // 22 characters of base64url are more than 128 bits.
      expect(token).toMatch(/^[\w-]{22,}$/);
      expect(JSON.stringify(rows)).not.toContain(token);
      const expiresAt = rows[0].expiresAt.getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(before + HOUR_MS);
      expect(expiresAt).toBeLessThanOrEqual(after + HOUR_MS);
    });

    it('makes only the older RESET tokens of this account invalid', async () => {
      // Registering creates a VERIFICATION token.
      await authService.register('anna_k', EMAIL, PASSWORD);
      await saveAdministrator();
      await requestToken(ADMIN_EMAIL);
      await requestToken();

      await requestToken();

      const rows = await readTokens();
      expect(rows.map(({ type, used }) => [type, used])).toEqual([
        [TokenType.VERIFICATION, false],
        [TokenType.RESET, false],
        [TokenType.RESET, true],
        [TokenType.RESET, false],
      ]);
    });

    it('leaves one valid token after two requests at the same time', async () => {
      await saveAnna();

      await Promise.all([
        authService.requestPasswordReset(EMAIL),
        authService.requestPasswordReset(EMAIL),
      ]);

      expect(emails.sent).toHaveLength(2);
      const rows = await readTokens();
      expect(rows).toHaveLength(2);
      expect(rows.filter((token) => token.isValid())).toHaveLength(1);
    });

    it('sends one email when the retry succeeds', async () => {
      await saveAnna();
      emails.failTimes(1);

      await authService.requestPasswordReset(EMAIL);

      expect(emails.attempts).toBe(2);
      expect(emails.sent).toHaveLength(1);
    });

    it('tries twice and throws no error when both attempts fail', async () => {
      await saveAnna();
      emails.failTimes(Infinity);

      await expect(
        authService.requestPasswordReset(EMAIL),
      ).resolves.toBeUndefined();

      expect(emails.attempts).toBe(2);
      expect(emails.sent).toEqual([]);
    });
  });

  describe('POST /api/auth/password-reset-email', () => {
    /** The endpoint does not wait for this method, so the tests must. */
    function spyOnMethod() {
      const method = jest.spyOn(authService, 'requestPasswordReset');
      return {
        method,
        finished: () =>
          Promise.allSettled(method.mock.results.map(({ value }) => value)),
      };
    }

    it.each([
      ['the email of an account', EMAIL, 0, 1],
      ['an unknown email', 'nobody@example.com', 0, 0],
      ['the email of a banned account', 'banned@example.com', 0, 0],
      ['no email address', 'anna.example.com', 0, 0],
      ['an email that cannot be sent', EMAIL, Infinity, 0],
    ])('answers the same for %s', async (_name, email, failures, sent) => {
      await saveAnna();
      await saveAnna({
        username: 'banned',
        email: 'banned@example.com',
        banned: true,
      });
      emails.failTimes(failures);
      const { method, finished } = spyOnMethod();

      const response = await post('password-reset-email', { email });
      await finished();

      expect(response.status).toBe(202);
      expect(response.body).toEqual({});
      expect(response.get('Set-Cookie')).toBeUndefined();
      expect(method).toHaveBeenCalledTimes(1);
      expect(emails.sent).toHaveLength(sent);
    });

    it('answers while the email service is still waiting', async () => {
      await saveAnna();
      let finishSending = (_sent: boolean): void => undefined;
      const sending = new Promise<boolean>((resolve) => {
        finishSending = resolve;
      });
      const sendEmail = jest
        .spyOn(emails, 'sendEmail')
        .mockReturnValue(sending);
      const { finished } = spyOnMethod();

      // Would never answer if the endpoint waited for the email.
      await post('password-reset-email', { email: EMAIL }).expect(202);

      finishSending(true);
      await finished();
      expect(sendEmail).toHaveBeenCalledTimes(1);
    });

    it('logs an error without the email and the link', async () => {
      const link = 'http://localhost/reset-password?token=abc';
      const log = jest.spyOn(Logger.prototype, 'error').mockReturnValue();
      const { method, finished } = spyOnMethod();
      method.mockRejectedValue(new TypeError(`${EMAIL} ${link}`));

      await post('password-reset-email', { email: EMAIL }).expect(202);
      await finished();

      expect(log).toHaveBeenCalledTimes(1);
      expect(log.mock.calls[0]).toEqual([
        'Creating or sending a link for a new password failed: TypeError',
      ]);
      // The server still runs.
      await request(app.getHttpServer()).get('/api').expect(200);
    });

    it.each([
      ['a missing email', {}],
      ['an empty email', { email: '' }],
      ['an email that is no string', { email: 1 }],
      ['no body', undefined],
    ])('names the field as required for %s', async (_name, body) => {
      const { method } = spyOnMethod();

      const response = await post('password-reset-email', body).expect(400);

      expect(response.body).toEqual({
        errors: { email: ['This field is required.'] },
      });
      expect(method).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/auth/check-reset-link', () => {
    async function expectRefused(body?: object): Promise<void> {
      const before = await readTables();

      const response = await post('check-reset-link', body).expect(400);

      expect(response.body).toEqual({ error: 'invalid_token' });
      await expect(readTables()).resolves.toEqual(before);
    }

    it('accepts a link twice and changes nothing', async () => {
      const anna = await saveAnna({ emailVerified: false });
      await startSession(anna);
      const token = await requestToken();
      const before = await readTables();

      for (let i = 0; i < 2; i += 1) {
        const response = await post('check-reset-link', { token }).expect(200);
        expect(response.body).toEqual({ valid: true });
        expect(response.get('Set-Cookie')).toBeUndefined();
      }

      await expect(readTables()).resolves.toEqual(before);
    });

    it('accepts a link that is 59 minutes old', async () => {
      await saveAnna();
      const token = await requestToken();
      await passMinutes(59);

      await post('check-reset-link', { token }).expect(200);
    });

    it('refuses a link that is 61 minutes old', async () => {
      await saveAnna();
      const token = await requestToken();
      await passMinutes(61);

      await expectRefused({ token });
    });

    it('refuses a used link', async () => {
      await saveAnna();
      const token = await requestToken();
      await authService.resetPassword(token, NEW_PASSWORD);

      await expectRefused({ token });
    });

    it('refuses the older link after a new request', async () => {
      await saveAnna();
      const older = await requestToken();
      const newer = await requestToken();

      await expectRefused({ token: older });
      await post('check-reset-link', { token: newer }).expect(200);
    });

    it('refuses the token of a verification link', async () => {
      await expectRefused({ token: await verificationToken() });
    });

    it.each([
      ['an unknown token', { token: 'unknown' }],
      ['an empty token', { token: '' }],
      ['a token that is no string', { token: 1 }],
      ['a missing token', {}],
      ['no body', undefined],
    ])('refuses %s', async (_name, body) => {
      await saveAnna();
      await requestToken();

      await expectRefused(body);
    });
  });

  describe('AuthService.endSessions', () => {
    it('ends all logins of this account only', async () => {
      const anna = await saveAnna();
      const admin = await saveAdministrator();
      const phone = await startSession(anna);
      const computer = await startSession(anna);
      const other = await startSession(admin);

      await authService.endSessions(anna);

      await expect(sessionOwners()).resolves.toEqual([admin.id]);
      for (const cookie of [phone, computer]) {
        const response = await getSession(cookie).expect(401);
        expect(response.body).toEqual({ error: 'session_expired' });
      }
      await getSession(other).expect(200);
    });
  });

  describe('AuthService.resetPassword', () => {
    async function expectRefused(token: string): Promise<void> {
      const before = await readTables();

      await expect(
        authService.resetPassword(token, NEW_PASSWORD),
      ).rejects.toBeInstanceOf(ResetRefusedError);

      await expect(readTables()).resolves.toEqual(before);
    }

    it('replaces the password of this account only', async () => {
      await saveAnna();
      await saveAdministrator();
      const token = await requestToken();

      await authService.resetPassword(token, NEW_PASSWORD);

      await expect(passwordWorks(NEW_PASSWORD)).resolves.toBe(true);
      await expect(passwordWorks(PASSWORD)).resolves.toBe(false);
      await expect(passwordWorks(PASSWORD, ADMIN_EMAIL)).resolves.toBe(true);
    });

    it('ends all logins of this account only', async () => {
      const anna = await saveAnna();
      const admin = await saveAdministrator();
      await startSession(anna);
      await startSession(anna);
      await startSession(admin);

      await authService.resetPassword(await requestToken(), NEW_PASSWORD);

      await expect(sessionOwners()).resolves.toEqual([admin.id]);
    });

    it('verifies an unverified email, so the login works', async () => {
      await saveAnna({ emailVerified: false });

      await authService.resetPassword(await requestToken(), NEW_PASSWORD);

      await expect(
        authService.login('anna_k', NEW_PASSWORD),
      ).resolves.toMatchObject({ emailVerified: true });
    });

    it('sets the password of an Administrator', async () => {
      await saveAdministrator();

      await authService.resetPassword(
        await requestToken(ADMIN_EMAIL),
        NEW_PASSWORD,
      );

      await expect(
        authService.login('admin', NEW_PASSWORD),
      ).resolves.toBeInstanceOf(Administrator);
    });

    it('works only once', async () => {
      await saveAnna();
      const token = await requestToken();
      await authService.resetPassword(token, 'another123');

      await expectRefused(token);
    });

    it('works only once for two requests at the same time', async () => {
      await saveAnna();
      const token = await requestToken();
      const passwords = ['newsecret1', 'newsecret2'];

      const results = await Promise.allSettled(
        passwords.map((each) => authService.resetPassword(token, each)),
      );

      const works = await Promise.all(
        passwords.map((each) => passwordWorks(each)),
      );
      expect(works.filter(Boolean)).toHaveLength(1);
      expect(results.map(({ status }) => status === 'fulfilled')).toEqual(
        works,
      );
      const refused = results.find(({ status }) => status === 'rejected');
      expect(refused).toMatchObject({ reason: expect.any(ResetRefusedError) });
    });

    it('accepts a link that is 59 minutes old', async () => {
      await saveAnna();
      const token = await requestToken();
      await passMinutes(59);

      await authService.resetPassword(token, NEW_PASSWORD);

      await expect(passwordWorks(NEW_PASSWORD)).resolves.toBe(true);
    });

    it('refuses a link that is 61 minutes old', async () => {
      await saveAnna();
      const token = await requestToken();
      await passMinutes(61);

      await expectRefused(token);
    });

    it('refuses the token of a verification link', async () => {
      await expectRefused(await verificationToken());
    });

    it('keeps an account banned that was banned after the email', async () => {
      const anna = await saveAnna();
      const token = await requestToken();
      await dataSource
        .getRepository(User)
        .update({ id: anna.id }, { banned: true });

      await authService.resetPassword(token, NEW_PASSWORD);

      await expect(
        authService.login('anna_k', NEW_PASSWORD),
      ).rejects.toMatchObject({ code: 'account_banned' });
    });

    it('changes nothing if ending the logins fails', async () => {
      const anna = await saveAnna({ emailVerified: false });
      await startSession(anna);
      const token = await requestToken();
      const before = await readTables();
      // Fails after the sessions were deleted, so this also shows that the
      // method uses the transaction.
      const endSessions = authService.endSessions.bind(authService);
      const failing = jest
        .spyOn(authService, 'endSessions')
        .mockImplementation(async (...args) => {
          await endSessions(...args);
          throw new Error('no connection');
        });

      await expect(
        authService.resetPassword(token, NEW_PASSWORD),
      ).rejects.toThrow('no connection');

      await expect(readTables()).resolves.toEqual(before);
      failing.mockRestore();
      await authService.resetPassword(token, NEW_PASSWORD);
      await expect(passwordWorks(NEW_PASSWORD)).resolves.toBe(true);
    });
  });

  describe('POST /api/auth/reset-password', () => {
    const RULE = [
      'Password must have at least 8 characters, a letter and a digit.',
    ];
    const REQUIRED = ['This field is required.'];

    function reset(
      token: unknown,
      password: unknown = NEW_PASSWORD,
      passwordConfirmation = password,
    ) {
      return post('reset-password', { token, password, passwordConfirmation });
    }

    function login(password: string) {
      return post('login', { nameOrEmail: 'anna_k', password });
    }

    it('sets the password without logging the person in', async () => {
      const anna = await saveAnna();
      const cookie = await startSession(anna);
      const token = await requestToken();

      const response = await reset(token).expect(200);

      // Empty, so it has no password data.
      expect(response.body).toEqual({});
      expect(response.get('Set-Cookie')).toBeUndefined();
      await expect(sessionOwners()).resolves.toEqual([]);
      const rows = await dataSource.query('SELECT * FROM account');
      expect(JSON.stringify(rows)).not.toContain(NEW_PASSWORD);
      const old = await getSession(cookie).expect(401);
      expect(old.body).toEqual({ error: 'session_expired' });
      await login(PASSWORD).expect(401);
      await login(NEW_PASSWORD).expect(200);
    });

    it('refuses a used link', async () => {
      await saveAnna();
      const token = await requestToken();
      await reset(token).expect(200);

      const response = await reset(token, 'another123').expect(400);

      expect(response.body).toEqual({ error: 'invalid_token' });
      await expect(passwordWorks(NEW_PASSWORD)).resolves.toBe(true);
    });

    it('refuses a link that was used after the check', async () => {
      await saveAnna();
      const token = await requestToken();
      await reset(token).expect(200);
      jest.spyOn(authService, 'checkResetToken').mockResolvedValue(true);

      const response = await reset(token, 'another123').expect(400);

      expect(response.body).toEqual({ error: 'invalid_token' });
    });

    it.each([
      ['an unknown token', { token: 'unknown' }],
      ['a token that is no string', { token: 1 }],
      ['a missing token', {}],
      ['no body', undefined],
    ])(
      'reports %s before a bad password and ends no login',
      async (_name, body) => {
        await startSession(await saveAnna());
        await requestToken();
        const before = await readTables();

        const response = await post(
          'reset-password',
          body && { ...body, password: 'short', passwordConfirmation: '' },
        ).expect(400);

        expect(response.body).toEqual({ error: 'invalid_token' });
        await expect(readTables()).resolves.toEqual(before);
      },
    );

    it.each([
      ['a broken rule', 'abc1234', 'abc1234', { password: RULE }],
      [
        'different passwords',
        'secret123',
        'secret124',
        { passwordConfirmation: ['Passwords do not match.'] },
      ],
      [
        'empty fields',
        '',
        '',
        { password: REQUIRED, passwordConfirmation: REQUIRED },
      ],
      [
        'passwords that are no strings',
        1,
        1,
        { password: REQUIRED, passwordConfirmation: REQUIRED },
      ],
    ])(
      'names the fields for %s and keeps the link and the login',
      async (_name, password, confirmation, errors) => {
        await startSession(await saveAnna());
        const token = await requestToken();
        const before = await readTables();

        const response = await reset(token, password, confirmation).expect(400);

        expect(response.body).toEqual({ errors });
        await expect(readTables()).resolves.toEqual(before);
        await reset(token).expect(200);
      },
    );

    it('refuses the token of a verification link', async () => {
      const token = await verificationToken();

      const response = await reset(token).expect(400);

      expect(response.body).toEqual({ error: 'invalid_token' });
      await expect(passwordWorks(PASSWORD)).resolves.toBe(true);
    });

    it('does not verify an email with the token of a reset link', async () => {
      await saveAnna({ emailVerified: false });
      const token = await requestToken();

      const response = await post('verify-email', { token }).expect(400);

      expect(response.body).toEqual({ error: 'invalid_token' });
      await expect(
        dataSource.getRepository(User).findOneByOrFail({ email: EMAIL }),
      ).resolves.toMatchObject({ emailVerified: false });
    });
  });
});
