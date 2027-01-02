import { type INestApplication, Logger } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { TokenType } from '../src/account/account.enums';
import { Administrator } from '../src/account/administrator.entity';
import { AuthService } from '../src/account/auth.service';
import { hashPassword } from '../src/account/password-hasher';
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
});
