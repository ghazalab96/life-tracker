import type { EmailService } from '../../src/email/email.service';

export interface SentEmail {
  to: string;
  subject: string;
  body: string;
}

/**
 * Stands in for `EMAIL_SERVICE` in e2e tests. Like the real adapter it makes
 * up to two attempts per email (NFR-13), but without waiting in between.
 */
export class FakeEmailService implements EmailService {
  /** Emails that were delivered, oldest first. */
  readonly sent: SentEmail[] = [];
  /** Every attempt, including the failed ones. */
  attempts = 0;
  private failuresLeft = 0;

  /** Makes the next `count` attempts fail. Use `Infinity` for "always". */
  failTimes(count: number): void {
    this.failuresLeft = count;
  }

  /** Forgets everything; call it before each test. */
  reset(): void {
    this.sent.length = 0;
    this.attempts = 0;
    this.failuresLeft = 0;
  }

  sendEmail(to: string, subject: string, body: string): Promise<boolean> {
    const email = { to, subject, body };
    return Promise.resolve(this.attempt(email) || this.attempt(email));
  }

  private attempt(email: SentEmail): boolean {
    this.attempts += 1;
    if (this.failuresLeft > 0) {
      this.failuresLeft -= 1;
      return false;
    }
    this.sent.push(email);
    return true;
  }
}
