import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';

/**
 * Counts the requests per endpoint and IP address. Set it on a handler
 * together with `@Throttle`, which has the limit. `ThrottlerGuard` also sets
 * the header `Retry-After`.
 */
@Injectable()
export class RateLimitGuard extends ThrottlerGuard {
  /** Answers with the code of the REST contract, not the package's text. */
  protected throwThrottlingException(): Promise<void> {
    throw new HttpException(
      { error: 'too_many_attempts' },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
