/** Injection token for `EmailService`: interfaces do not exist at runtime. */
export const EMAIL_SERVICE = Symbol('EMAIL_SERVICE');

export interface EmailService {
  /**
   * Sends a plain-text email and tries once more if that fails (NFR-13).
   * Never throws: returns whether one of the two attempts was accepted.
   */
  sendEmail(to: string, subject: string, body: string): Promise<boolean>;
}
