import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import type { Env } from '../config/env';
import type { EmailService } from './email.service';

const TIMEOUT_MS = 10_000;
const RETRY_DELAY_MS = 1_000;

/** Sends emails through the SMTP server from the `SMTP_*` variables. */
@Injectable()
export class SmtpEmailAdapter implements EmailService {
  private readonly logger = new Logger(SmtpEmailAdapter.name);
  private readonly transport: Transporter;
  private readonly from: string;

  constructor(config: ConfigService<Env, true>) {
    const user = config.get('SMTP_USER', { infer: true });
    const pass = config.get('SMTP_PASSWORD', { infer: true });
    this.from = config.get('MAIL_FROM', { infer: true });
    this.transport = createTransport({
      host: config.get('SMTP_HOST', { infer: true }),
      port: config.get('SMTP_PORT', { infer: true }),
      secure: config.get('SMTP_SECURE', { infer: true }),
      // Mailpit needs no login, so the user is empty in development.
      auth: user ? { user, pass } : undefined,
      dnsTimeout: TIMEOUT_MS,
      connectionTimeout: TIMEOUT_MS,
      greetingTimeout: TIMEOUT_MS,
      socketTimeout: TIMEOUT_MS,
    });
  }

  async sendEmail(to: string, subject: string, body: string): Promise<boolean> {
    if (await this.trySend(to, subject, body, 1)) {
      return true;
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    return this.trySend(to, subject, body, 2);
  }

  private async trySend(
    to: string,
    subject: string,
    body: string,
    attempt: number,
  ): Promise<boolean> {
    try {
      await this.transport.sendMail({
        from: this.from,
        to,
        subject,
        text: body,
      });
      return true;
    } catch (error) {
      this.logger.error(
        `Sending an email failed (attempt ${attempt} of 2): ${describeError(error)}`,
      );
      return false;
    }
  }
}

/**
 * Leaves out the text of an SMTP server's answer, because a server may quote
 * the email in it, and the body contains a secret link.
 */
function describeError(error: unknown): string {
  if (!(error instanceof Error)) {
    return 'unknown error';
  }
  const { code, responseCode } = error as {
    code?: string;
    responseCode?: number;
  };
  const name = code ?? error.name;
  if (responseCode !== undefined) {
    return `${name}, SMTP answer ${responseCode}`;
  }
  // Node leaves the message empty when localhost refuses on IPv4 and IPv6.
  return error.message || name;
}
