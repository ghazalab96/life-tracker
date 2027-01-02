import { createHash, randomBytes } from 'node:crypto';
import { SignInService } from '@nestjs/authentication';
import { Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, type EntityManager, QueryFailedError } from 'typeorm';
import { z } from 'zod';
import type { Env } from '../config/env';
import { EMAIL_SERVICE, type EmailService } from '../email/email.service';
import {
  Account,
  EMAIL_UNIQUE_INDEX,
  USERNAME_UNIQUE_INDEX,
  usernameEquals,
} from './account.entity';
import { TokenType } from './account.enums';
import { LoginRefusedError } from './login-refused.error';
import { DUMMY_PASSWORD_HASH, verifyPassword } from './password-hasher';
import { RegistrationRefusedError } from './registration-refused.error';
import {
  EMAIL_IN_USE,
  emailSchema,
  passwordSchema,
  type RegistrationErrors,
  USERNAME_IN_USE,
} from './registration.schema';
import { Token } from './token.entity';
import { User } from './user.entity';

const TOKEN_BYTES = 32;
const VERIFICATION_LIFETIME_MS = 24 * 60 * 60 * 1000;
const UNIQUE_VIOLATION = '23505';

@Injectable()
export class AuthService {
  private readonly appUrl: string;

  constructor(
    private readonly dataSource: DataSource,
    @Inject(EMAIL_SERVICE) private readonly emailService: EmailService,
    private readonly signInService: SignInService,
    config: ConfigService<Env, true>,
  ) {
    this.appUrl = config.get('APP_URL', { infer: true }).replace(/\/+$/, '');
  }

  /**
   * Creates an unverified User and sends the verification email. Expects the
   * username and email as cleaned by `RegistrationValidator`. The account stays
   * if the email cannot be sent; `emailSent` tells which case it was.
   *
   * @throws RegistrationRefusedError if the password breaks the rule or the
   *   username or email was taken in the meantime.
   */
  async register(
    username: string,
    email: string,
    password: string,
  ): Promise<{ user: User; emailSent: boolean }> {
    const checked = passwordSchema.safeParse(password);
    if (!checked.success) {
      throw new RegistrationRefusedError({
        password: z.flattenError(checked.error).formErrors,
      });
    }

    const user = new User();
    user.username = username;
    user.email = email;
    await user.changePassword(password);

    const token = await this.saveWithVerificationToken(user);
    // After the commit, so no transaction stays open while SMTP runs.
    const emailSent = await this.sendVerificationEmail(user, token);
    return { user, emailSent };
  }

  /**
   * Marks the email of the token's account as verified. Returns `false` and
   * changes nothing if the token is unknown, used, expired or no
   * `VERIFICATION` token.
   */
  verifyEmail(token: string): Promise<boolean> {
    return this.dataSource.transaction(async (manager) => {
      const found = await manager.findOneBy(Token, {
        value: hashToken(token),
        type: TokenType.VERIFICATION,
      });
      if (!found?.isValid()) {
        return false;
      }

      // Locks the account before the token, in the same order as
      // replaceVerificationToken, so the two cannot block each other.
      const user = await lockUnverifiedUser(manager, { id: found.accountId });
      if (!user) {
        return false;
      }
      // The token may have been used or replaced since it was read.
      const { affected } = await manager.update(
        Token,
        { id: found.id, used: false },
        { used: true },
      );
      if (!affected) {
        return false;
      }
      await manager.update(User, { id: user.id }, { emailVerified: true });
      return true;
    });
  }

  /**
   * Sends a new link to the unverified User with this email and makes the
   * older links invalid. Returns `false` only if the email could not be sent.
   * If there is no such User, it does nothing and returns `true`, so the
   * answer does not reveal accounts.
   */
  async requestVerificationEmail(email: string): Promise<boolean> {
    const checked = emailSchema.safeParse(email);
    if (!checked.success) {
      // No account can have an invalid address.
      return true;
    }

    const replaced = await this.replaceVerificationToken(checked.data);
    // After the commit, as in `register`.
    return replaced
      ? this.sendVerificationEmail(replaced.user, replaced.token)
      : true;
  }

  /**
   * Checks the login data and starts a session in this browser, which also
   * ends the browser's old session.
   *
   * @throws LoginRefusedError if the login data is wrong, the account is
   *   banned or the email is not verified. Only a person with the right
   *   password learns about the last two.
   */
  async login(nameOrEmail: string, password: string): Promise<Account> {
    const account = await this.findAccount(nameOrEmail.trim());
    // An unknown account costs one password check too, so both cases take
    // about the same time.
    const passwordIsRight = account
      ? await account.checkPassword(password)
      : await verifyPassword(password, DUMMY_PASSWORD_HASH);
    if (!account || !passwordIsRight) {
      throw new LoginRefusedError('wrong_credentials');
    }
    if (account.banned) {
      throw new LoginRefusedError('account_banned');
    }
    // An Administrator has no email to verify.
    if (account instanceof User && !account.emailVerified) {
      throw new LoginRefusedError('email_not_verified');
    }

    await this.signInService.signIn(String(account.id));
    return account;
  }

  /**
   * Ends the session of this browser and clears its cookie. Sessions of the
   * same account in other browsers stay.
   */
  async logout(): Promise<void> {
    // `false` means that another request ended the session first. The person
    // is logged out in both cases.
    await this.signInService.signOut();
  }

  /** Usernames cannot contain "@", so there is never a doubt. */
  private async findAccount(nameOrEmail: string): Promise<Account | null> {
    if (nameOrEmail.includes('\0')) {
      // No account can have it, and PostgreSQL refuses it with an error.
      return null;
    }
    return this.dataSource
      .getRepository(Account)
      .findOneBy(
        nameOrEmail.includes('@')
          ? { email: nameOrEmail.toLowerCase() }
          : { username: usernameEquals(nameOrEmail) },
      );
  }

  private replaceVerificationToken(
    email: string,
  ): Promise<{ user: User; token: string } | undefined> {
    return this.dataSource.transaction(async (manager) => {
      // With the lock, two requests at once still leave only one valid link.
      const user = await lockUnverifiedUser(manager, { email });
      if (!user) {
        return undefined;
      }
      await manager.update(
        Token,
        { accountId: user.id, type: TokenType.VERIFICATION, used: false },
        { used: true },
      );
      return { user, token: await createVerificationToken(manager, user) };
    });
  }

  /** Returns the token for the email link. */
  private async saveWithVerificationToken(user: User): Promise<string> {
    try {
      return await this.dataSource.transaction(async (manager) => {
        await manager.save(user);
        return createVerificationToken(manager, user);
      });
    } catch (error) {
      const errors = uniqueViolationErrors(error);
      throw errors ? new RegistrationRefusedError(errors) : error;
    }
  }

  private sendVerificationEmail(
    account: Account,
    token: string,
  ): Promise<boolean> {
    const body = `Hello ${account.username},

please confirm your email address by opening this link:
${this.appUrl}/verify-email?token=${token}

The link is valid for 24 hours. If you did not sign up for life tracker,
you can ignore this email.
`;
    return this.emailService.sendEmail(
      account.email,
      'Verify your email for life tracker',
      body,
    );
  }
}

/** Other transactions wait for this User until this one ends. */
function lockUnverifiedUser(
  manager: EntityManager,
  by: { id: number } | { email: string },
): Promise<User | null> {
  return manager.findOne(User, {
    where: { ...by, emailVerified: false },
    lock: { mode: 'pessimistic_write' },
  });
}

/** Stores only the hash; the returned token must appear only in the email. */
async function createVerificationToken(
  manager: EntityManager,
  account: Account,
): Promise<string> {
  const token = randomBytes(TOKEN_BYTES).toString('base64url');
  await manager.insert(Token, {
    accountId: account.id,
    value: hashToken(token),
    type: TokenType.VERIFICATION,
    expiresAt: new Date(Date.now() + VERIFICATION_LIFETIME_MS),
  });
  return token;
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/** Field errors if a username or email was taken, otherwise undefined. */
function uniqueViolationErrors(error: unknown): RegistrationErrors | undefined {
  if (!(error instanceof QueryFailedError)) {
    return undefined;
  }
  const { code, constraint } = error.driverError as {
    code?: string;
    constraint?: string;
  };
  if (code !== UNIQUE_VIOLATION) {
    return undefined;
  }
  switch (constraint) {
    case USERNAME_UNIQUE_INDEX:
      return { username: [USERNAME_IN_USE] };
    case EMAIL_UNIQUE_INDEX:
      return { email: [EMAIL_IN_USE] };
    default:
      return undefined;
  }
}
