import { BadRequestException, Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegistrationRefusedError } from './registration-refused.error';
import { RegistrationValidator } from './registration.validator';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly registrationValidator: RegistrationValidator,
    private readonly authService: AuthService,
  ) {}

  @Post('register')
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
}
