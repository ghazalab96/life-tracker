/** `AuthService.resetPassword` refused the link; it does not say why. */
export class ResetRefusedError extends Error {
  constructor() {
    super('The link for a new password was refused');
    this.name = 'ResetRefusedError';
  }
}
