import { z } from 'zod';

export const REQUIRED = 'This field is required.';
const USERNAME_FORMAT =
  'Username must be 3 to 30 characters: letters, digits, _ or -.';
const EMAIL_FORMAT = 'Enter a valid email address.';
const PASSWORD_RULE =
  'Password must have at least 8 characters, a letter and a digit.';
const PASSWORDS_DIFFER_TEXT = 'Passwords do not match.';
export const USERNAME_IN_USE = 'This username is already in use.';
export const EMAIL_IN_USE = 'This email is already in use.';

// `abort` stops at the first broken rule, so a field shows one message.
const usernameSchema = z
  .string({ error: REQUIRED })
  .trim()
  .min(1, { error: REQUIRED, abort: true })
  .regex(/^[a-zA-Z0-9_-]{3,30}$/, { error: USERNAME_FORMAT });

/** Trims and lowercases the address, so it can be compared with a stored one. */
export const emailSchema = z
  .string({ error: REQUIRED })
  .trim()
  .toLowerCase()
  .min(1, { error: REQUIRED, abort: true })
  .max(254, { error: EMAIL_FORMAT, abort: true })
  .pipe(z.email({ error: EMAIL_FORMAT }));

/** The password rule (FR 1.3). The password is never trimmed or changed. */
export const passwordSchema = z
  .string({ error: REQUIRED })
  .min(1, { error: REQUIRED, abort: true })
  .refine(
    (password) =>
      Array.from(password).length >= 8 &&
      /\p{L}/u.test(password) &&
      /[0-9]/.test(password),
    { error: PASSWORD_RULE },
  );

/** Both password fields, for every form that sets a password. */
export const passwordFields = {
  password: passwordSchema,
  passwordConfirmation: z
    .string({ error: REQUIRED })
    .min(1, { error: REQUIRED }),
};

/** The comparison of `passwordFields`; use it with `PASSWORDS_DIFFER`. */
export function passwordsMatch({
  password,
  passwordConfirmation,
}: {
  password: unknown;
  passwordConfirmation: unknown;
}): boolean {
  return (
    // A missing field already has its own message.
    !isFilledIn(password) ||
    !isFilledIn(passwordConfirmation) ||
    password === passwordConfirmation
  );
}

export const PASSWORDS_DIFFER = {
  error: PASSWORDS_DIFFER_TEXT,
  path: ['passwordConfirmation'],
  // Zod skips this check when a field is invalid, but the spec wants every
  // broken rule at once. So the values can be of any type here.
  when: () => true,
};

/** The format rules of a registration, without the uniqueness checks. */
export const registrationSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    ...passwordFields,
  })
  .refine(passwordsMatch, PASSWORDS_DIFFER);

export type Registration = z.infer<typeof registrationSchema>;

/** Error messages per field; a field without errors is left out. */
export type RegistrationErrors = Partial<Record<keyof Registration, string[]>>;

function isFilledIn(value: unknown): boolean {
  return typeof value === 'string' && value !== '';
}
