import { z } from 'zod';
import { resetPasswordSchema } from './reset-password.schema';

const REQUIRED = ['This field is required.'];
const RULE = [
  'Password must have at least 8 characters, a letter and a digit.',
];
const DIFFERENT = ['Passwords do not match.'];

function errorsOf(password: unknown, passwordConfirmation: unknown) {
  const result = resetPasswordSchema.safeParse({
    password,
    passwordConfirmation,
  });
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

describe('resetPasswordSchema', () => {
  it.each(['secret123', '  Secret 123 ', 'пароль 1'])(
    'accepts "%s" and does not change it',
    (password) => {
      const input = { password, passwordConfirmation: password };

      expect(resetPasswordSchema.parse(input)).toEqual(input);
    },
  );

  it.each([undefined, null, 12345678, ['secret123'], ''])(
    'names both fields as required for %p',
    (value) => {
      expect(errorsOf(value, value)).toEqual({
        password: REQUIRED,
        passwordConfirmation: REQUIRED,
      });
    },
  );

  it('names only the empty field as required', () => {
    expect(errorsOf('secret123', '')).toEqual({
      passwordConfirmation: REQUIRED,
    });
    expect(errorsOf('', 'secret123')).toEqual({ password: REQUIRED });
  });

  it.each(['abc1234', 'abcdefgh', '12345678'])(
    'refuses "%s", which breaks the rule',
    (password) => {
      expect(errorsOf(password, password)).toEqual({ password: RULE });
    },
  );

  it.each(['secret124', 'Secret123', 'secret123 '])(
    'refuses the different confirmation "%s"',
    (confirmation) => {
      expect(errorsOf('secret123', confirmation)).toEqual({
        passwordConfirmation: DIFFERENT,
      });
    },
  );

  it('reports several errors together', () => {
    expect(errorsOf('abc1234', 'abc12345')).toEqual({
      password: RULE,
      passwordConfirmation: DIFFERENT,
    });
    expect(errorsOf('abc1234', '')).toEqual({
      password: RULE,
      passwordConfirmation: REQUIRED,
    });
  });
});
