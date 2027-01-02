import type { RegistrationErrors } from './registration.schema';

/** `AuthService.register` refused the input; names the broken rules. */
export class RegistrationRefusedError extends Error {
  constructor(readonly errors: RegistrationErrors) {
    super('The registration was refused');
    this.name = 'RegistrationRefusedError';
  }
}
