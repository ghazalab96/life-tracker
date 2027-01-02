import { z } from 'zod';
import { loginSchema } from './login.schema';

const valid = { nameOrEmail: 'anna_k', password: 'secret123' };
const REQUIRED = ['This field is required.'];

function errorsOf(input: unknown) {
  const result = loginSchema.safeParse(input);
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

describe('loginSchema', () => {
  it('accepts valid input', () => {
    expect(loginSchema.parse(valid)).toEqual(valid);
  });

  it.each(Object.keys(valid))('refuses an empty %s', (field) => {
    expect(errorsOf({ ...valid, [field]: '' })).toEqual({ [field]: REQUIRED });
  });

  it.each(Object.keys(valid))('refuses a %s that is no string', (field) => {
    for (const value of [undefined, null, 12345678, ['secret123'], {}]) {
      expect(errorsOf({ ...valid, [field]: value })).toEqual({
        [field]: REQUIRED,
      });
    }
  });

  it('refuses only spaces as nameOrEmail', () => {
    expect(errorsOf({ ...valid, nameOrEmail: '   ' })).toEqual({
      nameOrEmail: REQUIRED,
    });
  });

  it.each([
    ['an empty object', {}],
    ['no body', undefined],
    ['null', null],
    ['a list', []],
    ['a string', 'anna_k'],
  ])('reports both fields at once for %s', (_name, body) => {
    expect(errorsOf(body)).toEqual({
      nameOrEmail: REQUIRED,
      password: REQUIRED,
    });
  });

  it('removes the spaces around nameOrEmail', () => {
    expect(
      loginSchema.parse({ ...valid, nameOrEmail: '  Anna@Example.com ' }),
    ).toMatchObject({ nameOrEmail: 'Anna@Example.com' });
  });

  it.each(['  Secret 123 ', '   ', 'short'])(
    'does not change or check the password "%s"',
    (password) => {
      expect(loginSchema.parse({ ...valid, password })).toMatchObject({
        password,
      });
    },
  );
});
