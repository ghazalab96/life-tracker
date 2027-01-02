import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import type { Account } from '../../src/account/account.entity';
import { TrackerType } from '../../src/account/account.enums';
import { Administrator } from '../../src/account/administrator.entity';
import { User } from '../../src/account/user.entity';
import { Membership } from '../../src/tracker-core/membership.entity';
import type { Role } from '../../src/tracker-core/tracker-core.enums';
import type { Tracker } from '../../src/tracker-core/tracker.entity';
import { TrackerService } from '../../src/tracker-core/tracker.service';
import { startSession } from './start-session';

export type Method = 'get' | 'post' | 'put' | 'delete';

function newAccount(username: string) {
  return { username, email: `${username}@example.com`, passwordHash: 'hash' };
}

export function saveUser(
  app: INestApplication,
  username: string,
): Promise<User> {
  return app.get(DataSource).getRepository(User).save(newAccount(username));
}

export function saveAdministrator(
  app: INestApplication,
  username: string,
): Promise<Administrator> {
  return app
    .get(DataSource)
    .getRepository(Administrator)
    .save(newAccount(username));
}

export function createTracker(
  app: INestApplication,
  owner: User,
): Promise<Tracker> {
  return app
    .get(TrackerService)
    .createTracker(owner, TrackerType.APPLICATION, 'Job hunt');
}

/** There is no page for this yet, so it is written into the table. */
export async function addMember(
  app: INestApplication,
  tracker: Tracker,
  user: User,
  role: Role,
): Promise<void> {
  await app
    .get(DataSource)
    .getRepository(Membership)
    .insert({ trackerId: tracker.id, userId: user.id, role });
}

/** Sends a request to /api/trackers as this account, or without a login. */
export async function sendToTrackers(
  app: INestApplication<App>,
  method: Method,
  path: string,
  account?: Account,
  body?: object,
) {
  const call = request(app.getHttpServer())[method](`/api/trackers${path}`);
  if (account) {
    call.set('Cookie', await startSession(app, account));
  }
  return body ? call.send(body) : call;
}
