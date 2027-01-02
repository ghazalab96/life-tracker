import type { SessionRecord } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { Session } from '../src/account/session.entity';
import { SessionStore } from '../src/account/session.store';
import { User } from '../src/account/user.entity';
import { createTestApp, truncateTables } from './support/test-app';

const ID = 'a'.repeat(64);
const OTHER_ID = 'b'.repeat(64);

describe('SessionStore (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;
  let store: SessionStore;
  let userId: string;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
    store = app.get(SessionStore);
  });

  beforeEach(async () => {
    await truncateTables(app);
    userId = await saveUser('anna');
  });

  afterAll(async () => {
    await app?.close();
  });

  async function saveUser(username: string): Promise<string> {
    const users = dataSource.getRepository(User);
    const { id } = await users.save(
      users.create({
        username,
        email: `${username}@example.com`,
        passwordHash: 'hash',
      }),
    );
    return String(id);
  }

  function record(fields: Partial<SessionRecord> = {}): SessionRecord {
    return {
      id: ID,
      userId,
      createdAt: new Date('2029-01-01T10:00:00Z'),
      lastActiveAt: new Date('2029-01-01T10:00:00Z'),
      expiresAt: new Date('2029-01-08T10:00:00Z'),
      ...fields,
    };
  }

  it('saves and reads a session', async () => {
    await store.createSession(record());

    await expect(store.getSession(ID)).resolves.toEqual(record());
    await expect(store.getSession(OTHER_ID)).resolves.toBeUndefined();
  });

  it('does not store metadata, such as an IP address', async () => {
    await store.createSession(record({ metadata: { ip: '192.0.2.1' } }));

    await expect(store.getSession(ID)).resolves.toEqual(record());
  });

  it('moves the activity only forward', async () => {
    await store.createSession(record());
    const later = new Date('2029-01-01T10:20:00Z');

    await store.touchSession(ID, later);
    await store.touchSession(ID, new Date('2029-01-01T10:10:00Z'));

    await expect(store.getSession(ID)).resolves.toEqual(
      record({ lastActiveAt: later }),
    );
  });

  it('does not bring a deleted session back with activity', async () => {
    await store.createSession(record());
    await store.deleteSession(ID);

    await store.touchSession(ID, new Date('2029-01-01T10:20:00Z'));

    await expect(store.getSession(ID)).resolves.toBeUndefined();
  });

  it('tells whether a call deleted the session', async () => {
    await store.createSession(record());

    await expect(store.deleteSession(ID)).resolves.toBe(true);
    await expect(store.deleteSession(ID)).resolves.toBe(false);
  });

  it('removes expired sessions when it creates one', async () => {
    const validId = 'c'.repeat(64);
    await store.createSession(record());
    await store.createSession(
      record({ id: validId, expiresAt: new Date('2029-02-01T10:00:00Z') }),
    );

    await store.createSession(
      record({
        id: OTHER_ID,
        createdAt: new Date('2029-01-08T10:00:01Z'),
        expiresAt: new Date('2029-01-15T10:00:01Z'),
      }),
    );

    const left = await dataSource
      .getRepository(Session)
      .find({ order: { id: 'ASC' } });
    expect(left.map((session) => session.id)).toEqual([OTHER_ID, validId]);
  });

  it('lists and deletes the sessions of one account only', async () => {
    const otherUserId = await saveUser('ben');
    await store.createSession(record());
    await store.createSession(record({ id: OTHER_ID, userId: otherUserId }));

    await expect(store.listUserSessions(userId)).resolves.toEqual([record()]);
    await store.deleteUserSessions(userId);

    await expect(store.listUserSessions(userId)).resolves.toEqual([]);
    await expect(store.getSession(OTHER_ID)).resolves.toBeDefined();
  });
});
