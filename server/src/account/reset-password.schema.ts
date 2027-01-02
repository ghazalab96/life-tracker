import { z } from 'zod';
import {
  passwordFields,
  PASSWORDS_DIFFER,
  passwordsMatch,
} from './registration.schema';

/** The new password, with the rule and the messages of the registration. */
export const resetPasswordSchema = z
  .object(passwordFields)
  .refine(passwordsMatch, PASSWORDS_DIFFER);
