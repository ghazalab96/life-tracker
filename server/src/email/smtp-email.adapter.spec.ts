import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport } from 'nodemailer';
import type { Env } from '../config/env';
import { SmtpEmailAdapter } from './smtp-email.adapter';

jest.mock('nodemailer', () => ({ createTransport: jest.fn() }));

const env = {
  SMTP_HOST: 'mail.example.com',
  SMTP_PORT: 1025,
  SMTP_SECURE: false,
  SMTP_USER: '',
  SMTP_PASSWORD: '',
  MAIL_FROM: 'life tracker <no-reply@life-tracker.local>',
};

describe('SmtpEmailAdapter', () => {
  const sendMail = jest.fn();
  let logError: jest.SpyInstance;

  beforeEach(() => {
    jest.useFakeTimers();
    sendMail.mockReset();
    jest.mocked(createTransport).mockReset();
    jest.mocked(createTransport).mockReturnValue({ sendMail } as never);
    logError = jest.spyOn(Logger.prototype, 'error').mockReturnValue();
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  function createAdapter(variables: Partial<Env> = {}): SmtpEmailAdapter {
    return new SmtpEmailAdapter(new ConfigService({ ...env, ...variables }));
  }

  async function send(): Promise<boolean> {
    const result = createAdapter().sendEmail(
      'anna@example.com',
      'Hello',
      'the secret body',
    );
    await jest.advanceTimersByTimeAsync(1000);
    return result;
  }

  it('returns true after one call when the first attempt works', async () => {
    sendMail.mockResolvedValue({});

    await expect(send()).resolves.toBe(true);

    expect(sendMail).toHaveBeenCalledTimes(1);
    expect(sendMail).toHaveBeenCalledWith({
      from: env.MAIL_FROM,
      to: 'anna@example.com',
      subject: 'Hello',
      text: 'the secret body',
    });
    expect(logError).not.toHaveBeenCalled();
  });

  it('returns true after two calls when only the first attempt fails', async () => {
    sendMail.mockRejectedValueOnce(new Error('refused')).mockResolvedValue({});

    await expect(send()).resolves.toBe(true);

    expect(sendMail).toHaveBeenCalledTimes(2);
  });

  it('returns false after two calls when both attempts fail', async () => {
    sendMail.mockRejectedValue(new Error('refused'));

    await expect(send()).resolves.toBe(false);

    expect(sendMail).toHaveBeenCalledTimes(2);
    expect(logError).toHaveBeenCalledTimes(2);
  });

  it('returns false when the transport throws instead of rejecting', async () => {
    sendMail.mockImplementation(() => {
      throw new Error('broken');
    });

    await expect(send()).resolves.toBe(false);

    expect(sendMail).toHaveBeenCalledTimes(2);
  });

  it('waits 1 second before the second attempt', async () => {
    sendMail.mockRejectedValue(new Error('refused'));
    const result = createAdapter().sendEmail('anna@example.com', 'Hello', '');

    await jest.advanceTimersByTimeAsync(999);
    expect(sendMail).toHaveBeenCalledTimes(1);

    await jest.advanceTimersByTimeAsync(1);
    expect(sendMail).toHaveBeenCalledTimes(2);
    await result;
  });

  it('logs the failure without the body, even if the server quotes it', async () => {
    sendMail.mockRejectedValue(
      Object.assign(new Error('Message failed: 550 spam: the secret body'), {
        code: 'EMESSAGE',
        responseCode: 550,
      }),
    );

    await send();

    const logged = JSON.stringify(logError.mock.calls);
    expect(logged).toContain('EMESSAGE, SMTP answer 550');
    expect(logged).not.toContain('the secret body');
  });

  it('logs the error code when the error has no message', async () => {
    sendMail.mockRejectedValue(
      Object.assign(new Error(''), { code: 'ECONNREFUSED' }),
    );

    await send();

    expect(logError).toHaveBeenCalledWith(
      expect.stringContaining('ECONNREFUSED'),
    );
  });

  it('uses the SMTP settings with 10-second timeouts and no login', () => {
    createAdapter();

    expect(createTransport).toHaveBeenCalledWith({
      host: 'mail.example.com',
      port: 1025,
      secure: false,
      auth: undefined,
      dnsTimeout: 10_000,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 10_000,
    });
  });

  it('logs in when SMTP_USER is set', () => {
    createAdapter({ SMTP_USER: 'mailer', SMTP_PASSWORD: 'pw' });

    expect(createTransport).toHaveBeenCalledWith(
      expect.objectContaining({ auth: { user: 'mailer', pass: 'pw' } }),
    );
  });
});
