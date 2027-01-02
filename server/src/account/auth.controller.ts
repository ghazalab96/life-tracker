import { Authenticate } from '@nestjs/authentication';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Logger,
  Post,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Throttle, minutes } from '@nestjs/throttler';
import { z } from 'zod';
import { AuthService } from './auth.service';
import { LoginRefusedError } from './login-refused.error';
import { loginSchema } from './login.schema';
import { RateLimitGuard } from './rate-limit.guard';
import { RegistrationRefusedError } from './registration-refused.error';
import { REQUIRED } from './registration.schema';
import { RegistrationValidator } from './registration.validator';
import { type SessionInfo, toSessionInfo } from './session-info';

const verifyEmailSchema = z.object({ token: z.string() });
/** The body of both requests for a link. */
const linkRequestSchema = z.object({ email: z.string().trim().min(1) });

// Open to Visitors. Not @Public(), which would skip the cookie, so the request
// would not restart the 30 minutes of a logged-in person.
@Authenticate({ optional: true })
@Controller('auth')
export class AuthController {
  private readonly logger = new Logger(AuthController.name);

  constructor(
    private readonly registrationValidator: RegistrationValidator,
    private readonly authService: AuthService,
  ) {}

  @Post('register')
  @UseGuards(RateLimitGuard)
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  async register(
    @Body() body: unknown,
  ): Promise<{ username: string; email: string; emailSent: boolean }> {
    const result = await this.registrationValidator.validate(body);
    if ('errors' in result) {
      throw new BadRequestException({ errors: result.errors });
    }

    const { username, email, password } = result.registration;
    try {
      const { user, emailSent } = await this.authService.register(
        username,
        email,
        password,
      );
      // Named one by one, so the password hash never gets into the answer.
      return { username: user.username, email: user.email, emailSent };
    } catch (error) {
      if (error instanceof RegistrationRefusedError) {
        throw new BadRequestException({ errors: error.errors });
      }
      throw error;
    }
  }

  /** Also sets the session cookie; `SignInService` does that. */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UseGuards(RateLimitGuard)
  @Throttle({ default: { limit: 10, ttl: minutes(1) } })
  async login(@Body() body: unknown): Promise<SessionInfo> {
    const input = loginSchema.safeParse(body);
    if (!input.success) {
      throw new BadRequestException({
        errors: z.flattenError(input.error).fieldErrors,
      });
    }

    const { nameOrEmail, password } = input.data;
    try {
      return toSessionInfo(await this.authService.login(nameOrEmail, password));
    } catch (error) {
      if (error instanceof LoginRefusedError) {
        throw error.code === 'wrong_credentials'
          ? new UnauthorizedException({ error: error.code })
          : new ForbiddenException({ error: error.code });
      }
      throw error;
    }
  }

  @Post('verify-email')
  @HttpCode(HttpStatus.OK)
  async verifyEmail(@Body() body: unknown): Promise<{ verified: true }> {
    const input = verifyEmailSchema.safeParse(body);
    if (
      !input.success ||
      !(await this.authService.verifyEmail(input.data.token))
    ) {
      throw new BadRequestException({ error: 'invalid_token' });
    }
    return { verified: true };
  }

  @Post('verification-email')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(RateLimitGuard)
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  async requestVerificationEmail(
    @Body() body: unknown,
  ): Promise<Record<string, never>> {
    const input = linkRequestSchema.safeParse(body);
    if (!input.success) {
      throw new BadRequestException({ errors: { email: [REQUIRED] } });
    }
    if (!(await this.authService.requestVerificationEmail(input.data.email))) {
      throw new ServiceUnavailableException({ error: 'email_not_sent' });
    }
    // The same answer whether or not an account uses the email.
    return {};
  }

  /**
   * Answers without waiting for the search or the email, so neither the answer
   * nor its time shows whether an account uses the email.
   */
  @Post('password-reset-email')
  @HttpCode(HttpStatus.ACCEPTED)
  @UseGuards(RateLimitGuard)
  @Throttle({ default: { limit: 5, ttl: minutes(1) } })
  requestPasswordReset(@Body() body: unknown): Record<string, never> {
    const input = linkRequestSchema.safeParse(body);
    if (!input.success) {
      throw new BadRequestException({ errors: { email: [REQUIRED] } });
    }
    // Without the catch, an error would stop the Node process.
    this.authService
      .requestPasswordReset(input.data.email)
      .catch((error: unknown) => {
        this.logger.error(
          `Creating or sending a link for a new password failed: ${errorName(error)}`,
        );
      });
    return {};
  }
}

/** Leaves out the message, because it may contain the email or the link. */
function errorName(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'unknown error';
  }
  const { code } = error as { code?: unknown };
  return typeof code === 'string' ? `${error.name} (${code})` : error.name;
}
