import { z } from 'zod';
import { registrationSchema } from './registration.schema';

const valid = {
  username: 'anna_k',
  email: 'anna@example.com',
  password: 'secret123',
  passwordConfirmation: 'secret123',
};

const REQUIRED = ['This field is required.'];
const USERNAME = [
  'Username must be 3 to 30 characters: letters, digits, _ or -.',
];
const EMAIL = ['Enter a valid email address.'];
const PASSWORD = [
  'Password must have at least 8 characters, a letter and a digit.',
];
const DIFFERENT = ['Passwords do not match.'];

function errorsOf(input: unknown) {
  const result = registrationSchema.safeParse(input);
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

function withPassword(password: string) {
  return { ...valid, password, passwordConfirmation: password };
}

describe('registrationSchema', () => {
  it('accepts valid input', () => {
    expect(registrationSchema.parse(valid)).toEqual(valid);
  });

  describe('required fields', () => {
    it.each(Object.keys(valid))('refuses an empty %s', (field) => {
      expect(errorsOf({ ...valid, [field]: '' })).toEqual({
        [field]: REQUIRED,
      });
    });

    it.each(Object.keys(valid))('refuses a %s that is no string', (field) => {
      for (const value of [undefined, null, 12345678, ['secret123'], {}]) {
        expect(errorsOf({ ...valid, [field]: value })).toEqual({
          [field]: REQUIRED,
        });
      }
    });

    it.each(['username', 'email'])('refuses only spaces as %s', (field) => {
      expect(errorsOf({ ...valid, [field]: '   ' })).toEqual({
        [field]: REQUIRED,
      });
    });
  });

  describe('username', () => {
    it.each(['abc', 'Anna-K_9', 'a'.repeat(30)])('accepts "%s"', (username) => {
      expect(errorsOf({ ...valid, username })).toEqual({});
    });

    it.each(['ab', 'a'.repeat(31), 'anna k!', 'änna', 'anna\nk'])(
      'refuses "%s"',
      (username) => {
        expect(errorsOf({ ...valid, username })).toEqual({
          username: USERNAME,
        });
      },
    );

    it('is trimmed and keeps its case', () => {
      const result = registrationSchema.parse({
        ...valid,
        username: '  Anna_K ',
      });

      expect(result.username).toBe('Anna_K');
    });

    it('is checked after trimming', () => {
      expect(errorsOf({ ...valid, username: ' ab ' })).toEqual({
        username: USERNAME,
      });
    });
  });

  describe('email', () => {
    it('is trimmed and lowercased', () => {
      const result = registrationSchema.parse({
        ...valid,
        email: ' Anna@Example.COM ',
      });

      expect(result.email).toBe('anna@example.com');
    });

    it.each(['anna.example.com', 'anna@', '@example.com', 'an na@example.com'])(
      'refuses "%s"',
      (email) => {
        expect(errorsOf({ ...valid, email })).toEqual({ email: EMAIL });
      },
    );

    it('has at most 254 characters', () => {
      const domain = `${`${'a'.repeat(60)}.`.repeat(3)}${'a'.repeat(55)}.com`;
      const email = (length: number) =>
        `${'b'.repeat(length - domain.length - 1)}@${domain}`;

      expect(email(254)).toHaveLength(254);
      expect(errorsOf({ ...valid, email: email(254) })).toEqual({});
      expect(errorsOf({ ...valid, email: email(255) })).toEqual({
        email: EMAIL,
      });
    });
  });

  describe('password', () => {
    it.each(['abcdefg1', 'pä$$ w0rd', 'äääääää1', '        a1'])(
      'accepts "%s"',
      (password) => {
        expect(errorsOf(withPassword(password))).toEqual({});
      },
    );

    it.each(['abc1234', 'abcdefgh', '12345678', '        ', '😀😀😀a1'])(
      'refuses "%s"',
      (password) => {
        expect(errorsOf(withPassword(password))).toEqual({
          password: PASSWORD,
        });
      },
    );

    it('is used exactly as typed', () => {
      const password = '  Secret 123 ';

      expect(registrationSchema.parse(withPassword(password))).toMatchObject({
        password,
      });
    });
  });

  describe('password confirmation', () => {
    it.each(['secret124', 'Secret123', 'secret123 '])(
      'refuses "%s" for "secret123"',
      (passwordConfirmation) => {
        expect(errorsOf({ ...valid, passwordConfirmation })).toEqual({
          passwordConfirmation: DIFFERENT,
        });
      },
    );
  });

  it('reports every broken rule at once', () => {
    expect(
      errorsOf({
        username: 'ab',
        email: 'anna.example.com',
        password: 'short',
        passwordConfirmation: 'other',
      }),
    ).toEqual({
      username: USERNAME,
      email: EMAIL,
      password: PASSWORD,
      passwordConfirmation: DIFFERENT,
    });
  });

  it('reports every missing field at once', () => {
    expect(errorsOf({})).toEqual({
      username: REQUIRED,
      email: REQUIRED,
      password: REQUIRED,
      passwordConfirmation: REQUIRED,
    });
  });
});
