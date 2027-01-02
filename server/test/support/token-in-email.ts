/** Returns the token of the verification or reset link in an email body. */
export function tokenInEmail(body: string): string {
  const match = /\/(?:verify-email|reset-password)\?token=([\w-]+)$/m.exec(
    body,
  );
  if (!match) {
    throw new Error('The email has no link with a token');
  }
  return match[1];
}
