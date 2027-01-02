import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { TokenType } from '../src/account/account.enums';
import { Administrator } from '../src/account/administrator.entity';
import { AuthService } from '../src/account/auth.service';
import { Token } from '../src/account/token.entity';
import { User } from '../src/account/user.entity';
import type { FakeEmailService } from './support/fake-email.service';
import {
  createTestApp,
  getFakeEmailService,
  truncateTables,
} from './support/test-app';
import { tokenInEmail } from './support/token-in-email';

const EMAIL = 'anna@example.com';
const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;

describe('Email verification (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let emails: FakeEmailService;
  let authService: AuthService;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    emails = getFakeEmailService(app);
    authService = app.get(AuthService);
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

  /** Registers anna and returns the token from the email. */
  async function register(): Promise<string> {
    await authService.register('anna_k', EMAIL, 'secret123');
    const token = lastToken();
    emails.reset();
    return token;
  }

  /** Registers anna as if it had happened `ageMs` ago. */
  async function registerInThePast(ageMs: number): Promise<string> {
    const now = Date.now();
    const clock = jest.spyOn(Date, 'now').mockReturnValue(now - ageMs);
    const token = await register();
    clock.mockRestore();
    return token;
  }

  function lastToken(): string {
    return tokenInEmail(emails.sent[emails.sent.length - 1].body);
  }

  async function isVerified(): Promise<boolean> {
    const user = await dataSource
      .getRepository(User)
      .findOneByOrFail({ email: EMAIL });
    return user.emailVerified;
  }

  function changeTokens(fields: Partial<Token>) {
    return dataSource.getRepository(Token).update({ used: false }, fields);
  }

  function readTables(): Promise<unknown[]> {
    return Promise.all([
      dataSource.query('SELECT * FROM account ORDER BY id'),
      dataSource.query('SELECT * FROM token ORDER BY id'),
    ]);
  }

  async function saveAdministrator(email: string): Promise<void> {
    const administrators = dataSource.getRepository(Administrator);
    await administrators.save(
      administrators.create({
        username: 'admin',
        email,
        passwordHash: 'hash',
      }),
    );
  }

  describe('AuthService.verifyEmail', () => {
    async function expectRefused(token: string): Promise<void> {
      const before = await readTables();

      await expect(authService.verifyEmail(token)).resolves.toBe(false);

      await expect(readTables()).resolves.toEqual(before);
    }

    it('verifies the email and marks the token as used', async () => {
      const token = await register();
      await authService.register('ben', 'ben@example.com', 'secret123');

      await expect(authService.verifyEmail(token)).resolves.toBe(true);

      // Only anna's account and token change.
      const users = await dataSource
        .getRepository(User)
        .find({ order: { id: 'ASC' }, relations: { tokens: true } });
      expect(
        users.map((user) => [
          user.username,
          user.emailVerified,
          user.tokens.map((each) => each.used),
        ]),
      ).toEqual([
        ['anna_k', true, [true]],
        ['ben', false, [false]],
      ]);
    });

    it('refuses a used token', async () => {
      const token = await register();
      await authService.verifyEmail(token);

      await expectRefused(token);
    });

    it('refuses a token marked as used while the email is unverified', async () => {
      const token = await register();
      await changeTokens({ used: true });

      await expectRefused(token);
    });

    it('refuses an expired token', async () => {
      const token = await register();
      await changeTokens({ expiresAt: new Date(Date.now() - 1000) });

      await expectRefused(token);
    });

    it('refuses an unknown token', async () => {
      await register();

      await expectRefused('unknown');
    });

    it('refuses the stored hash of a token', async () => {
      await register();
      const { value } = await dataSource
        .getRepository(Token)
        .findOneByOrFail({});

      await expectRefused(value);
    });

    it('refuses a RESET token', async () => {
      const token = await register();
      await changeTokens({ type: TokenType.RESET });

      await expectRefused(token);
    });

    it('accepts a token that is 23 hours and 59 minutes old', async () => {
      const token = await registerInThePast(DAY_MS - MINUTE_MS);

      await expect(authService.verifyEmail(token)).resolves.toBe(true);

      await expect(isVerified()).resolves.toBe(true);
    });

    it('refuses a token that is 24 hours and 1 minute old', async () => {
      const token = await registerInThePast(DAY_MS + MINUTE_MS);

      await expectRefused(token);
    });

    it('verifies only once for two clicks at the same time', async () => {
      const token = await register();

      const results = await Promise.all([
        authService.verifyEmail(token),
        authService.verifyEmail(token),
      ]);

      expect(results.filter(Boolean)).toHaveLength(1);
      await expect(isVerified()).resolves.toBe(true);
    });
  });

  describe('POST /api/auth/verify-email', () => {
    it('answers 200 for a valid token', async () => {
      const token = await register();

      const response = await post('verify-email', { token }).expect(200);

      expect(response.body).toEqual({ verified: true });
      // Opening the link does not log the Visitor in.
      expect(response.headers).not.toHaveProperty('set-cookie');
      await expect(isVerified()).resolves.toBe(true);
    });

    it('answers 400 when the same link is opened again', async () => {
      const token = await register();
      await post('verify-email', { token }).expect(200);

      const response = await post('verify-email', { token }).expect(400);

      expect(response.body).toEqual({ error: 'invalid_token' });
    });

    it.each([
      ['an unknown token', { token: 'unknown' }],
      ['an empty token', { token: '' }],
      ['a token that is no string', { token: 1 }],
      ['a missing token', {}],
      ['no body', undefined],
    ])('answers 400 for %s', async (_name, body) => {
      await register();

      const response = await post('verify-email', body).expect(400);

      expect(response.body).toEqual({ error: 'invalid_token' });
      await expect(isVerified()).resolves.toBe(false);
    });
  });

  describe('AuthService.requestVerificationEmail', () => {
    async function expectNothingSent(email: string): Promise<void> {
      const before = await readTables();

      await expect(authService.requestVerificationEmail(email)).resolves.toBe(
        true,
      );

      expect(emails.attempts).toBe(0);
      await expect(readTables()).resolves.toEqual(before);
    }

    it('sends a new link, matching the email regardless of case', async () => {
      const oldToken = await register();

      await expect(
        authService.requestVerificationEmail(' Anna@Example.com '),
      ).resolves.toBe(true);

      expect(emails.sent).toHaveLength(1);
      expect(emails.sent[0]).toMatchObject({
        to: EMAIL,
        subject: 'Verify your email for life tracker',
      });
      expect(lastToken()).not.toBe(oldToken);
    });

    it('refuses the old token and accepts the new one', async () => {
      const oldToken = await register();
      await authService.requestVerificationEmail(EMAIL);

      await expect(authService.verifyEmail(oldToken)).resolves.toBe(false);
      await expect(isVerified()).resolves.toBe(false);
      await expect(authService.verifyEmail(lastToken())).resolves.toBe(true);
      await expect(isVerified()).resolves.toBe(true);
    });

    it('gives a new 24-hour link when the old one has expired', async () => {
      await registerInThePast(2 * DAY_MS);
      const before = Date.now();

      await authService.requestVerificationEmail(EMAIL);

      const token = await dataSource
        .getRepository(Token)
        .findOneByOrFail({ used: false });
      const expiresAt = token.expiresAt.getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(before + DAY_MS);
      expect(expiresAt).toBeLessThanOrEqual(Date.now() + DAY_MS);
      await expect(authService.verifyEmail(lastToken())).resolves.toBe(true);
    });

    it('keeps RESET tokens and the tokens of other accounts', async () => {
      await register();
      await changeTokens({ type: TokenType.RESET });
      await authService.register('ben', 'ben@example.com', 'secret123');

      await authService.requestVerificationEmail(EMAIL);

      await expect(
        dataSource.getRepository(Token).countBy({ used: false }),
      ).resolves.toBe(3);
    });

    it('leaves one valid link after two requests at the same time', async () => {
      await register();

      await Promise.all([
        authService.requestVerificationEmail(EMAIL),
        authService.requestVerificationEmail(EMAIL),
      ]);

      expect(emails.sent).toHaveLength(2);
      await expect(
        dataSource.getRepository(Token).countBy({ used: false }),
      ).resolves.toBe(1);
    });

    it('sends nothing for an unknown email', async () => {
      await register();

      await expectNothingSent('nobody@example.com');
    });

    it('sends nothing for a verified email', async () => {
      await authService.verifyEmail(await register());

      await expectNothingSent(EMAIL);
    });

    it('sends nothing for the email of an Administrator', async () => {
      await saveAdministrator('admin@example.com');

      await expectNothingSent('admin@example.com');
    });
  });

  describe('POST /api/auth/verification-email', () => {
    it('answers 202 and sends a link for an unverified email', async () => {
      await register();

      const response = await post('verification-email', {
        email: 'Anna@example.com',
      }).expect(202);

      expect(response.body).toEqual({});
      expect(emails.sent).toHaveLength(1);
      await post('verify-email', { token: lastToken() }).expect(200);
    });

    it.each([
      ['an unknown', 'nobody@example.com'],
      ['a verified', EMAIL],
      ['an Administrator', 'admin@example.com'],
      ['an invalid', 'not an email\0'],
    ])(
      'answers the same for %s email and sends nothing',
      async (_name, email) => {
        await authService.verifyEmail(await register());
        await saveAdministrator('admin@example.com');

        const response = await post('verification-email', { email }).expect(
          202,
        );

        expect(response.body).toEqual({});
        expect(emails.attempts).toBe(0);
      },
    );

    it('answers 202 when the retry succeeds', async () => {
      await register();
      emails.failTimes(1);

      await post('verification-email', { email: EMAIL }).expect(202);

      expect(emails.attempts).toBe(2);
      expect(emails.sent).toHaveLength(1);
    });

    it('answers 503 when both attempts fail', async () => {
      await register();
      emails.failTimes(2);

      const response = await post('verification-email', {
        email: EMAIL,
      }).expect(503);

      expect(response.body).toEqual({ error: 'email_not_sent' });
      expect(emails.attempts).toBe(2);
      await expect(isVerified()).resolves.toBe(false);
    });

    it.each([
      ['a missing email', {}],
      ['an empty email', { email: ' ' }],
      ['an email that is no string', { email: 1 }],
      ['no body', undefined],
    ])('names the field as required for %s', async (_name, body) => {
      const response = await post('verification-email', body).expect(400);

      expect(response.body).toEqual({
        errors: { email: ['This field is required.'] },
      });
    });
  });
});
