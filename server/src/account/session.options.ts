import type { AuthenticationModuleOptions } from '@nestjs/authentication';

/** The session settings of `@nestjs/authentication` for the given `APP_URL`. */
export function sessionOptions(appUrl: string) {
  const { origin, protocol } = new URL(appUrl);
  // Safari does not accept a Secure cookie on http://localhost.
  const secure = protocol === 'https:';
  return {
    // The package's own default names. Set here because SessionErrorFilter
    // needs the name too.
    cookieName: secure ? '__Host-sid' : 'sid',
    // NFR-06: a login ends after 30 minutes without a request.
    idleTtl: '30m',
    // Every request restarts the 30 minutes; the default is once per minute.
    touchInterval: 0,
    // The upper limit, even with activity.
    absoluteTtl: '7d',
    cookie: { secure, sameSite: 'lax', path: '/' },
    // The Vite proxy changes the Host header, so the check for requests from
    // other websites needs the real address.
    trustedOrigins: [origin],
    // No `metadata`: no IP address or browser name is stored (NFR-07).
  } satisfies AuthenticationModuleOptions['session'];
}
