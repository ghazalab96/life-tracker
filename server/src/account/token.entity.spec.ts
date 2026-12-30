import { Token } from './token.entity';

describe('Token.isValid', () => {
  const now = new Date('2026-01-15T12:00:00Z');

  beforeEach(() => {
    jest.useFakeTimers({ now });
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  function createToken(used: boolean, expiresAt: string): Token {
    const token = new Token();
    token.used = used;
    token.expiresAt = new Date(expiresAt);
    return token;
  }

  it('is true for an unused token that expires in the future', () => {
    expect(createToken(false, '2026-01-15T12:00:01Z').isValid()).toBe(true);
  });

  it('is false for a used token', () => {
    expect(createToken(true, '2026-01-16T12:00:00Z').isValid()).toBe(false);
  });

  it('becomes false at the moment the token expires', () => {
    const token = createToken(false, '2026-01-16T12:00:00Z');

    jest.advanceTimersByTime(24 * 60 * 60 * 1000 - 1);
    expect(token.isValid()).toBe(true);

    jest.advanceTimersByTime(1);
    expect(token.isValid()).toBe(false);
  });
});
