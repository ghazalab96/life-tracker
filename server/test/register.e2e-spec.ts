import { createHash } from 'node:crypto';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { Account } from '../src/account/account.entity';
import { TokenType } from '../src/account/account.enums';
import { Administrator } from '../src/account/administrator.entity';
import { AuthService } from '../src/account/auth.service';
import { RegistrationRefusedError } from '../src/account/registration-refused.error';
import { Token } from '../src/account/token.entity';
import { User } from '../src/account/user.entity';
import { loadEnv } from '../src/config/env';
import type { FakeEmailService } from './support/fake-email.service';
import {
  createTestApp,
  getFakeEmailService,
  truncateTables,
} from './support/test-app';

const USERNAME_IN_USE = ['This username is already in use.'];
const EMAIL_IN_USE = ['This email is already in use.'];
const EMAIL_FORMAT = ['Enter a valid email address.'];
const PASSWORD_RULE = [
  'Password must have at least 8 characters, a letter and a digit.',
];
const REQUIRED = ['This field is required.'];

const DAY_MS = 24 * 60 * 60 * 1000;

const anna = {
  username: 'anna_k',
  email: 'anna@example.com',
  password: 'secret123',
  passwordConfirmation: 'secret123',
};

describe('Registration (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let emails: FakeEmailService;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    emails = getFakeEmailService(app);
  });

  beforeEach(async () => {
    await truncateTables(app);
    emails.reset();
  });

  afterAll(async () => {
    await app?.close();
  });

  function post(body?: object) {
    return request(app.getHttpServer()).post('/api/auth/register').send(body);
  }

  function saveUser(fields: Partial<User>): Promise<User> {
    const users = dataSource.getRepository(User);
    return users.save(
      users.create({
        username: 'someone',
        email: 'someone@example.com',
        passwordHash: 'hash',
        emailVerified: true,
        ...fields,
      }),
    );
  }

  function countAccounts(): Promise<number> {
    return dataSource.getRepository(Account).count();
  }

  /** The request is refused with exactly these errors and changes nothing. */
  async function expectRefused(
    body: object | undefined,
    errors: Record<string, string[]>,
  ): Promise<void> {
    const before = await countAccounts();

    const response = await post(body).expect(400);

    expect(response.body).toEqual({ errors });
    await expect(countAccounts()).resolves.toBe(before);
    expect(emails.attempts).toBe(0);
  }

  function tokenInEmail(body: string): string {
    const match = /\/verify-email\?token=([\w-]+)$/m.exec(body);
    if (!match) {
      throw new Error('The email has no verification link');
    }
    return match[1];
  }

  describe('POST /api/auth/register', () => {
    it('creates the account and sends one verification email', async () => {
      const response = await post(anna).expect(201);

      expect(response.body).toEqual({
        username: 'anna_k',
        email: 'anna@example.com',
        emailSent: true,
      });
      expect(emails.sent).toHaveLength(1);
      const [{ to, subject, body }] = emails.sent;
      expect(to).toBe('anna@example.com');
      expect(subject).toBe('Verify your email for life tracker');
      const appUrl = loadEnv().APP_URL.replace(/\/+$/, '');
      expect(body).toBe(
        `Hello anna_k,

please confirm your email address by opening this link:
${appUrl}/verify-email?token=${tokenInEmail(body)}

The link is valid for 24 hours. If you did not sign up for life tracker,
you can ignore this email.
`,
      );
    });

    it('answers without the password and its hash', async () => {
      const response = await post(anna).expect(201);

      const user = await dataSource.getRepository(User).findOneByOrFail({});
      expect(response.text).not.toContain(anna.password);
      expect(response.text).not.toContain(user.passwordHash);
      expect(response.text).not.toContain('scrypt');
    });

    it('trims username and email and stores the email in lowercase', async () => {
      const response = await post({
        ...anna,
        username: ' Anna_K ',
        email: ' Anna@Example.COM ',
      }).expect(201);

      const stored = { username: 'Anna_K', email: 'anna@example.com' };
      expect(response.body).toMatchObject(stored);
      await expect(
        dataSource.getRepository(User).findOneByOrFail({}),
      ).resolves.toMatchObject(stored);
    });

    it('accepts a password with special characters', async () => {
      const password = 'pä$$ w0rd';

      await post({
        ...anna,
        password,
        passwordConfirmation: password,
      }).expect(201);

      const user = await dataSource.getRepository(User).findOneByOrFail({});
      await expect(user.checkPassword(password)).resolves.toBe(true);
    });

    it('refuses the password "abc"', async () => {
      await expectRefused(
        { ...anna, password: 'abc', passwordConfirmation: 'abc' },
        { password: PASSWORD_RULE },
      );
    });

    it('refuses different passwords', async () => {
      await expectRefused(
        { ...anna, passwordConfirmation: 'secret124' },
        { passwordConfirmation: ['Passwords do not match.'] },
      );
    });

    it.each([
      ['no body', undefined],
      ['an empty object', {}],
      ['an array', [anna]],
    ])('names every field as required for %s', async (_name, body) => {
      await expectRefused(body, {
        username: REQUIRED,
        email: REQUIRED,
        password: REQUIRED,
        passwordConfirmation: REQUIRED,
      });
    });
  });

  describe('username and email in use', () => {
    it('refuses a used username regardless of case', async () => {
      await saveUser({ username: 'Anna_K' });

      await expectRefused(anna, { username: USERNAME_IN_USE });
    });

    it('refuses a used email regardless of case', async () => {
      await saveUser({ email: 'anna@example.com' });

      await expectRefused(
        { ...anna, email: 'ANNA@example.com' },
        { email: EMAIL_IN_USE },
      );
    });

    it('refuses the email of an unverified account', async () => {
      await saveUser({ email: 'anna@example.com', emailVerified: false });

      await expectRefused(anna, { email: EMAIL_IN_USE });
    });

    it('refuses the email of an Administrator with the same message', async () => {
      const administrators = dataSource.getRepository(Administrator);
      await administrators.save(
        administrators.create({
          username: 'admin',
          email: 'admin@example.com',
          passwordHash: 'hash',
        }),
      );

      await expectRefused(
        { ...anna, email: 'Admin@example.com' },
        { email: EMAIL_IN_USE },
      );
    });

    it('does not read "_" in a username as a wildcard', async () => {
      await saveUser({ username: 'annaXk' });

      await post(anna).expect(201);
    });

    it('reports a used username together with format errors', async () => {
      await saveUser({ username: 'anna_k' });

      await expectRefused(
        {
          username: 'anna_k',
          email: 'anna.example.com',
          password: 'short',
          passwordConfirmation: 'short',
        },
        {
          username: USERNAME_IN_USE,
          email: EMAIL_FORMAT,
          password: PASSWORD_RULE,
        },
      );
    });

    it('reports a used username and a used email together', async () => {
      await saveUser({ username: 'anna_k', email: 'anna@example.com' });

      await expectRefused(anna, {
        username: USERNAME_IN_USE,
        email: EMAIL_IN_USE,
      });
    });

    it('creates one account for two requests at the same time', async () => {
      const responses = await Promise.all([
        post(anna),
        post({ ...anna, username: 'ANNA_K', email: 'other@example.com' }),
      ]);

      const statuses = responses.map((each) => each.status);
      expect(statuses.sort((a, b) => a - b)).toEqual([201, 400]);
      const refused = responses.find((each) => each.status === 400);
      expect(refused?.body).toEqual({ errors: { username: USERNAME_IN_USE } });
      await expect(countAccounts()).resolves.toBe(1);
      expect(emails.sent).toHaveLength(1);
    });
  });

  describe('AuthService.register', () => {
    let authService: AuthService;

    beforeAll(() => {
      authService = app.get(AuthService);
    });

    async function expectRefusedByService(
      registration: Promise<unknown>,
      errors: Record<string, string[]>,
    ): Promise<void> {
      const error: unknown = await registration.then(
        () => undefined,
        (reason: unknown) => reason,
      );
      expect(error).toBeInstanceOf(RegistrationRefusedError);
      expect((error as RegistrationRefusedError).errors).toEqual(errors);
      expect(emails.attempts).toBe(0);
    }

    it('stores an unverified User with a hashed password', async () => {
      const { user, emailSent } = await authService.register(
        'anna_k',
        'anna@example.com',
        'secret123',
      );

      expect(emailSent).toBe(true);
      const [row] = await dataSource.query('SELECT * FROM account');
      expect(row).toEqual({
        id: user.id,
        role: 'USER',
        username: 'anna_k',
        email: 'anna@example.com',
        password_hash: expect.stringMatching(/^scrypt\$/),
        banned: false,
        created_at: expect.any(Date),
        email_verified: false,
        dark_mode: false,
        enabled_modules: [],
        pending_email: null,
        permissions: null,
      });
      await expect(user.checkPassword('secret123')).resolves.toBe(true);
      await expect(user.checkPassword('secret124')).resolves.toBe(false);
    });

    it('stores only the SHA-256 of the token in the link, for 24 hours', async () => {
      const before = Date.now();
      const { user } = await authService.register(
        'anna_k',
        'anna@example.com',
        'secret123',
      );
      const after = Date.now();

      const raw = tokenInEmail(emails.sent[0].body);
      expect(Buffer.from(raw, 'base64url')).toHaveLength(32);
      const tokens = await dataSource.getRepository(Token).find();
      expect(tokens).toHaveLength(1);
      expect(tokens[0]).toMatchObject({
        accountId: user.id,
        value: createHash('sha256').update(raw).digest('hex'),
        type: TokenType.VERIFICATION,
        used: false,
      });
      const expiresAt = tokens[0].expiresAt.getTime();
      expect(expiresAt).toBeGreaterThanOrEqual(before + DAY_MS);
      expect(expiresAt).toBeLessThanOrEqual(after + DAY_MS);
    });

    it('gives different hashes and tokens to two accounts with the same password', async () => {
      const first = await authService.register(
        'anna',
        'anna@example.com',
        'secret123',
      );
      const second = await authService.register(
        'ben',
        'ben@example.com',
        'secret123',
      );

      expect(first.user.passwordHash).not.toBe(second.user.passwordHash);
      const [one, two] = emails.sent.map((email) => tokenInEmail(email.body));
      expect(one).not.toBe(two);
    });

    it('checks the password rule again', async () => {
      await expectRefusedByService(
        authService.register('anna_k', 'anna@example.com', 'abc'),
        { password: PASSWORD_RULE },
      );
      await expect(countAccounts()).resolves.toBe(0);
    });

    // Calling the service directly skips the uniqueness checks of
    // RegistrationValidator, so the database refuses the second account.
    it('turns a unique violation of the username into its field error', async () => {
      await saveUser({ username: 'Anna_K' });

      await expectRefusedByService(
        authService.register('anna_k', 'anna@example.com', 'secret123'),
        { username: USERNAME_IN_USE },
      );
    });

    it('turns a unique violation of the email into its field error', async () => {
      await saveUser({ email: 'anna@example.com' });

      await expectRefusedByService(
        authService.register('anna_k', 'anna@example.com', 'secret123'),
        { email: EMAIL_IN_USE },
      );
    });
  });

  describe('when sending the email fails (alternative flow 5b)', () => {
    it('delivers one email when the retry succeeds', async () => {
      emails.failTimes(1);

      const response = await post(anna).expect(201);

      expect(response.body).toMatchObject({ emailSent: true });
      expect(emails.attempts).toBe(2);
      expect(emails.sent).toHaveLength(1);
    });

    it('keeps the account when both attempts fail', async () => {
      emails.failTimes(2);

      const response = await post(anna).expect(201);

      expect(response.body).toEqual({
        username: 'anna_k',
        email: 'anna@example.com',
        emailSent: false,
      });
      expect(emails.attempts).toBe(2);
      expect(emails.sent).toEqual([]);
      const user = await dataSource
        .getRepository(User)
        .findOneByOrFail({ email: 'anna@example.com' });
      expect(user.emailVerified).toBe(false);
      await expect(dataSource.getRepository(Token).count()).resolves.toBe(1);
    });
  });
});
