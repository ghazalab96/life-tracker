/** The codes of the REST contract for a refused login. */
export type LoginRefusal =
  'wrong_credentials' | 'account_banned' | 'email_not_verified';

/** `AuthService.login` refused the login; `code` names the reason. */
export class LoginRefusedError extends Error {
  constructor(readonly code: LoginRefusal) {
    super(`The login was refused: ${code}`);
    this.name = 'LoginRefusedError';
  }
}
