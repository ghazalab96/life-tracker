import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Raw, Repository } from 'typeorm';
import { z } from 'zod';
import { Account } from './account.entity';
import {
  EMAIL_IN_USE,
  type Registration,
  type RegistrationErrors,
  registrationSchema,
  USERNAME_IN_USE,
} from './registration.schema';

export type RegistrationResult =
  { registration: Registration } | { errors: RegistrationErrors };

/** Checks a registration request and reports all broken rules together. */
@Injectable()
export class RegistrationValidator {
  constructor(
    @InjectRepository(Account)
    private readonly accounts: Repository<Account>,
  ) {}

  /** Returns either the cleaned input or the errors of each field. */
  async validate(body: unknown): Promise<RegistrationResult> {
    // A missing body or one that is no object has none of the fields.
    const input = isObject(body) ? body : {};
    const result = registrationSchema.safeParse(input);
    const errors: RegistrationErrors = result.success
      ? {}
      : z.flattenError(result.error).fieldErrors;

    // Only a field with a valid format can be in use. The repository of
    // Account finds Users and Administrators (FR 1.4).
    const { username, email } = registrationSchema.shape;
    if (!errors.username) {
      const value = username.parse(input.username);
      if (await this.isUsernameInUse(value)) {
        errors.username = [USERNAME_IN_USE];
      }
    }
    if (!errors.email) {
      const value = email.parse(input.email);
      if (await this.accounts.existsBy({ email: value })) {
        errors.email = [EMAIL_IN_USE];
      }
    }

    return result.success && Object.keys(errors).length === 0
      ? { registration: result.data }
      : { errors };
  }

  private isUsernameInUse(username: string): Promise<boolean> {
    // Same expression as the unique index on lower(username).
    return this.accounts.existsBy({
      username: Raw((column) => `lower(${column}) = lower(:username)`, {
        username,
      }),
    });
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
