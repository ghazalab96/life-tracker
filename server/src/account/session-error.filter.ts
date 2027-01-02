import {
  AUTHENTICATION_MODULE_OPTIONS,
  type AuthenticationModuleOptions,
} from '@nestjs/authentication';
import {
  type ArgumentsHost,
  Catch,
  Inject,
  UnauthorizedException,
} from '@nestjs/common';
import { BaseExceptionFilter } from '@nestjs/core';
import type { Request, Response } from 'express';

/**
 * Tells a time-out apart from a missing login. Logging out clears the cookie,
 * and the cookie lives longer than the 30 minutes. So a cookie without a
 * session means that the time is over.
 */
@Catch(UnauthorizedException)
export class SessionErrorFilter extends BaseExceptionFilter {
  constructor(
    @Inject(AUTHENTICATION_MODULE_OPTIONS)
    private readonly options: AuthenticationModuleOptions,
  ) {
    super();
  }

  catch(exception: UnauthorizedException, host: ArgumentsHost): void {
    // Any other 401, such as a wrong password, keeps its own answer.
    if (exception.errorCode !== 'missing_credentials') {
      super.catch(exception, host);
      return;
    }

    const http = host.switchToHttp();
    const { cookieName, cookie } = this.options.session ?? {};
    let error = 'not_logged_in';
    if (
      cookieName &&
      hasCookie(http.getRequest<Request>().headers.cookie, cookieName)
    ) {
      error = 'session_expired';
      // A browser only accepts this with the attributes the cookie was set with.
      http
        .getResponse<Response>()
        .clearCookie(cookieName, { ...cookie, httpOnly: true });
    }
    super.catch(new UnauthorizedException({ error }), host);
  }
}

function hasCookie(header: string | undefined, name: string): boolean {
  return (header ?? '')
    .split(';')
    .some((pair) => pair.trim().startsWith(`${name}=`));
}
