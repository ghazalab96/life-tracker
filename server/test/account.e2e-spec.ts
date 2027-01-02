import type { INestApplication } from '@nestjs/common';
import { DataSource, QueryFailedError } from 'typeorm';
import {
  Account,
  EMAIL_UNIQUE_INDEX,
  USERNAME_UNIQUE_INDEX,
} from '../src/account/account.entity';
import { AdminPermission, TokenType } from '../src/account/account.enums';
import { Administrator } from '../src/account/administrator.entity';
import { Session } from '../src/account/session.entity';
import { Token } from '../src/account/token.entity';
import { User } from '../src/account/user.entity';
import { createTestApp, truncateTables } from './support/test-app';

describe('Account tables (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  beforeEach(async () => {
    await truncateTables(app);
  });

  afterAll(async () => {
    await app?.close();
  });

  function saveUser(username: string, email: string): Promise<User> {
    const users = dataSource.getRepository(User);
    return users.save(users.create({ username, email, passwordHash: 'hash' }));
  }

  function saveAdministrator(
    username: string,
    email: string,
  ): Promise<Administrator> {
    const administrators = dataSource.getRepository(Administrator);
    return administrators.save(
      administrators.create({
        username,
        email,
        passwordHash: 'hash',
        permissions: [AdminPermission.BAN_ACCOUNTS],
      }),
    );
  }

  function saveToken(account: Account, value: string): Promise<Token> {
    const tokens = dataSource.getRepository(Token);
    return tokens.save(
      tokens.create({
        account,
        value,
        type: TokenType.VERIFICATION,
        expiresAt: new Date('2030-01-01T00:00:00Z'),
      }),
    );
  }

  async function expectUniqueViolation(
    save: Promise<unknown>,
    constraint: string,
  ): Promise<void> {
    const error: unknown = await save.then(
      () => undefined,
      (reason: unknown) => reason,
    );
    expect(error).toBeInstanceOf(QueryFailedError);
    expect((error as QueryFailedError).driverError).toMatchObject({
      code: '23505',
      constraint,
    });
  }

  it('saves a User with the defaults', async () => {
    const { id } = await saveUser('Anna_K', 'anna@example.com');

    const user = await dataSource.getRepository(User).findOneByOrFail({ id });

    expect(user).toEqual({
      id: 1,
      username: 'Anna_K',
      email: 'anna@example.com',
      passwordHash: 'hash',
      banned: false,
      createdAt: expect.any(Date),
      emailVerified: false,
      darkMode: false,
      enabledModules: [],
      pendingEmail: null,
    });
  });

  it('keeps Users and Administrators apart in one table', async () => {
    await saveUser('anna', 'anna@example.com');
    await saveAdministrator('admin', 'admin@example.com');

    const accounts = await dataSource
      .getRepository(Account)
      .find({ order: { id: 'ASC' } });

    expect(accounts[0]).toBeInstanceOf(User);
    expect(accounts[1]).toBeInstanceOf(Administrator);
    expect(accounts[1]).toMatchObject({
      permissions: [AdminPermission.BAN_ACCOUNTS],
    });
    await expect(
      dataSource.query('SELECT role FROM account ORDER BY id'),
    ).resolves.toEqual([{ role: 'USER' }, { role: 'ADMINISTRATOR' }]);
  });

  it('refuses two usernames that differ only in case', async () => {
    await saveUser('Anna_K', 'anna@example.com');

    await expectUniqueViolation(
      saveUser('anna_k', 'other@example.com'),
      USERNAME_UNIQUE_INDEX,
    );
  });

  it('refuses the email of an Administrator for a User', async () => {
    await saveAdministrator('admin', 'admin@example.com');

    await expectUniqueViolation(
      saveUser('anna', 'admin@example.com'),
      EMAIL_UNIQUE_INDEX,
    );
  });

  it('refuses the same token value twice', async () => {
    const user = await saveUser('anna', 'anna@example.com');
    await saveToken(user, 'a'.repeat(64));

    await expectUniqueViolation(
      saveToken(user, 'a'.repeat(64)),
      'UQ_token_value',
    );
  });

  it('finds the account of a token and the tokens of an account', async () => {
    const user = await saveUser('anna', 'anna@example.com');
    const { id } = await saveToken(user, 'a'.repeat(64));

    const token = await dataSource
      .getRepository(Token)
      .findOneOrFail({ where: { id }, relations: { account: true } });
    const account = await dataSource
      .getRepository(Account)
      .findOneOrFail({ where: { id: user.id }, relations: { tokens: true } });

    expect(token.used).toBe(false);
    expect(token.accountId).toBe(user.id);
    expect(token.account).toBeInstanceOf(User);
    expect(account.tokens.map((each) => each.id)).toEqual([id]);
  });

  it('deletes the tokens together with their account', async () => {
    const user = await saveUser('anna', 'anna@example.com');
    await saveToken(user, 'a'.repeat(64));

    await dataSource.getRepository(User).delete(user.id);

    await expect(dataSource.getRepository(Token).count()).resolves.toBe(0);
  });

  it('deletes the sessions together with their account', async () => {
    const anna = await saveUser('anna', 'anna@example.com');
    const ben = await saveUser('ben', 'ben@example.com');
    const sessions = dataSource.getRepository(Session);
    const times = {
      createdAt: new Date(),
      lastActiveAt: new Date(),
      expiresAt: new Date('2030-01-01T00:00:00Z'),
    };
    await sessions.insert([
      { id: 'a'.repeat(64), accountId: anna.id, ...times },
      { id: 'b'.repeat(64), accountId: ben.id, ...times },
    ]);

    await dataSource.getRepository(User).delete(anna.id);

    const left = await sessions.find();
    expect(left.map((session) => session.accountId)).toEqual([ben.id]);
  });

  it('allows NULL only where the design says so', async () => {
    // A generated migration would try to undo this, see user.entity.ts.
    const columns: { name: string }[] = await dataSource.query(
      `SELECT column_name AS name FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name IN ('account', 'token', 'session')
         AND is_nullable = 'YES'
       ORDER BY column_name`,
    );

    expect(columns.map((column) => column.name)).toEqual([
      'pending_email',
      'permissions',
    ]);
  });
});
