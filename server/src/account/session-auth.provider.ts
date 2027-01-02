import {
  AuthenticationRegistry,
  SessionCookieProvider,
  type SessionRecord,
} from '@nestjs/authentication';
import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Account } from './account.entity';

/**
 * Tells the global guard who sends a request. It loads the account every
 * time, so a deleted account is logged out at once.
 */
@Injectable()
export class SessionAuth extends SessionCookieProvider<Account> {
  constructor(
    @InjectRepository(Account)
    private readonly accounts: Repository<Account>,
    registry: AuthenticationRegistry,
  ) {
    super();
    registry.registerProvider(this);
  }

  /** `null` ends the session. */
  protected validate(session: SessionRecord): Promise<Account | null> {
    return this.accounts.findOneBy({ id: Number(session.userId) });
  }
}
