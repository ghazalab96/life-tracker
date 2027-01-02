import {
  AuthenticationStorage,
  type SessionRecord,
  type SessionStore as AuthenticationSessionStore,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { LessThan, LessThanOrEqual, Repository } from 'typeorm';
import { Session } from './session.entity';

/**
 * Keeps the sessions of `@nestjs/authentication` in the table `session`. The
 * package uses strings as user ids; here they are the integer `account_id`.
 */
@Injectable()
export class SessionStore implements AuthenticationSessionStore {
  constructor(
    @InjectRepository(Session)
    private readonly sessions: Repository<Session>,
    storage: AuthenticationStorage,
  ) {
    storage.registerSource({ sessions: this });
  }

  /** May return an expired session; the package checks the times. */
  async getSession(id: string): Promise<SessionRecord | undefined> {
    const session = await this.sessions.findOneBy({ id });
    return session ? toRecord(session) : undefined;
  }

  /** Also removes expired rows, so no scheduled job is needed. */
  async createSession(record: SessionRecord): Promise<void> {
    // Named one by one: `mfa` and `metadata` are not stored (NFR-07).
    await this.sessions.insert({
      id: record.id,
      accountId: Number(record.userId),
      createdAt: record.createdAt,
      lastActiveAt: record.lastActiveAt,
      expiresAt: record.expiresAt,
    });
    await this.sessions.delete({
      expiresAt: LessThanOrEqual(record.createdAt),
    });
  }

  /**
   * One conditional UPDATE, so a request that runs while the person logs out
   * cannot bring the session back.
   */
  async touchSession(id: string, lastActiveAt: Date): Promise<void> {
    await this.sessions.update(
      { id, lastActiveAt: LessThan(lastActiveAt) },
      { lastActiveAt },
    );
  }

  /** Returns whether this call deleted the session. */
  async deleteSession(id: string): Promise<boolean> {
    const { affected } = await this.sessions.delete({ id });
    return Boolean(affected);
  }

  async listUserSessions(userId: string): Promise<SessionRecord[]> {
    const sessions = await this.sessions.findBy({ accountId: Number(userId) });
    return sessions.map(toRecord);
  }

  async deleteUserSessions(userId: string): Promise<void> {
    await this.sessions.delete({ accountId: Number(userId) });
  }
}

function toRecord(session: Session): SessionRecord {
  return {
    id: session.id,
    userId: String(session.accountId),
    createdAt: session.createdAt,
    lastActiveAt: session.lastActiveAt,
    expiresAt: session.expiresAt,
  };
}
