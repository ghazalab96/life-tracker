import { sessionOptions } from './session.options';

describe('sessionOptions', () => {
  it('uses a Secure cookie with the __Host- prefix for an https address', () => {
    const options = sessionOptions('https://life-tracker.example');

    expect(options.cookie.secure).toBe(true);
    expect(options.cookieName).toBe('__Host-sid');
  });

  it('uses a cookie without Secure for an http address', () => {
    const options = sessionOptions('http://localhost:5173');

    expect(options.cookie.secure).toBe(false);
    expect(options.cookieName).toBe('sid');
  });

  it.each([
    ['http://localhost:5173', 'http://localhost:5173'],
    ['https://life-tracker.example/', 'https://life-tracker.example'],
    ['https://example.com/life-tracker', 'https://example.com'],
  ])('trusts only the origin of %s', (appUrl, origin) => {
    expect(sessionOptions(appUrl).trustedOrigins).toEqual([origin]);
  });

  it('ends a login after 30 minutes, and every request restarts them', () => {
    expect(sessionOptions('http://localhost:5173')).toMatchObject({
      idleTtl: '30m',
      touchInterval: 0,
      absoluteTtl: '7d',
    });
  });

  it('stores no data about the browser', () => {
    expect(sessionOptions('http://localhost:5173')).not.toHaveProperty(
      'metadata',
    );
  });
});
