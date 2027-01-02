/** Returns the token of the verification link in an email body. */
export function tokenInEmail(body: string): string {
  const match = /\/verify-email\?token=([\w-]+)$/m.exec(body);
  if (!match) {
    throw new Error('The email has no verification link');
  }
  return match[1];
}
