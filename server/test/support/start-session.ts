import { SessionService } from '@nestjs/authentication';
import type { INestApplication } from '@nestjs/common';
import type { Account } from '../../src/account/account.entity';

/** Starts a session without a login and returns the `Cookie` header. */
export async function startSession(
  app: INestApplication,
  account: Account,
): Promise<string> {
  const { cookie } = await app.get(SessionService).create(String(account.id));
  return cookie.split(';')[0];
}
