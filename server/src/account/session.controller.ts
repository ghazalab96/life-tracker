import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { Account } from './account.entity';
import { AuthService } from './auth.service';
import { type SessionInfo, toSessionInfo } from './session-info';

/** The endpoints under /api/auth that need a login. */
@Controller('auth')
export class SessionController {
  constructor(private readonly authService: AuthService) {}

  @Get('session')
  getSession(@CurrentUser() account: Account): SessionInfo {
    return toSessionInfo(account);
  }

  /** Also clears the session cookie; `SignInService` does that. */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(): Promise<Record<string, never>> {
    await this.authService.logout();
    return {};
  }
}
