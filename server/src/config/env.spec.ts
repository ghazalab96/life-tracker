import { validateEnv } from './env';

const validVariables = {
  DB_HOST: 'localhost',
  DB_PORT: '5433',
  DB_NAME: 'life_tracker',
  DB_USER: 'life_tracker',
  DB_PASSWORD: 'change_me',
  APP_URL: 'http://localhost:5173',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1025',
  SMTP_SECURE: 'false',
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  MAIL_FROM: 'life tracker <no-reply@life-tracker.local>',
};

describe('validateEnv', () => {
  it('accepts valid variables and converts ports and booleans', () => {
    expect(validateEnv(validVariables)).toEqual({
      ...validVariables,
      DB_PORT: 5433,
      SMTP_PORT: 1025,
      SMTP_SECURE: false,
    });
  });

  it('reads SMTP_SECURE "true" as true', () => {
    const env = validateEnv({ ...validVariables, SMTP_SECURE: 'true' });

    expect(env.SMTP_SECURE).toBe(true);
  });

  it.each(Object.keys(validVariables))(
    'names %s when it is missing',
    (name) => {
      const variables: Record<string, string> = { ...validVariables };
      delete variables[name];

      expect(() => validateEnv(variables)).toThrow(`- ${name}: `);
    },
  );

  it('names every missing variable at once', () => {
    expect(() => validateEnv({})).toThrow(/DB_HOST[^]*APP_URL[^]*MAIL_FROM/);
  });

  it.each([
    ['DB_PORT', 'abc'],
    ['DB_PORT', ''],
    ['SMTP_PORT', '70000'],
    ['SMTP_SECURE', 'maybe'],
    ['APP_URL', 'localhost:5173'],
    ['DB_PASSWORD', ''],
  ])('refuses %s with the value "%s"', (name, value) => {
    expect(() => validateEnv({ ...validVariables, [name]: value })).toThrow(
      `- ${name}: `,
    );
  });
});
