import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get } from '@nestjs/common';
import { Account } from './account.entity';
import { type SessionInfo, toSessionInfo } from './session-info';

/** The endpoints under /api/auth that need a login. */
@Controller('auth')
export class SessionController {
  @Get('session')
  getSession(@CurrentUser() account: Account): SessionInfo {
    return toSessionInfo(account);
  }
}
