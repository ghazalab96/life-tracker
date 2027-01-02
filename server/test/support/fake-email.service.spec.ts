import { FakeEmailService } from './fake-email.service';

describe('FakeEmailService', () => {
  const email = { to: 'anna@example.com', subject: 'Hello', body: 'Hi Anna' };
  let fake: FakeEmailService;

  beforeEach(() => {
    fake = new FakeEmailService();
  });

  function send(): Promise<boolean> {
    return fake.sendEmail(email.to, email.subject, email.body);
  }

  it('records a sent email', async () => {
    await expect(send()).resolves.toBe(true);

    expect(fake.sent).toEqual([email]);
    expect(fake.attempts).toBe(1);
  });

  it('delivers one email when only the first attempt fails', async () => {
    fake.failTimes(1);

    await expect(send()).resolves.toBe(true);

    expect(fake.sent).toEqual([email]);
    expect(fake.attempts).toBe(2);
  });

  it('returns false after two failures and then works again', async () => {
    fake.failTimes(2);

    await expect(send()).resolves.toBe(false);
    expect(fake.sent).toEqual([]);
    expect(fake.attempts).toBe(2);

    await expect(send()).resolves.toBe(true);
    expect(fake.sent).toEqual([email]);
  });

  it('can fail on every attempt until it is reset', async () => {
    fake.failTimes(Infinity);
    await expect(send()).resolves.toBe(false);
    await expect(send()).resolves.toBe(false);

    fake.reset();

    expect(fake.attempts).toBe(0);
    await expect(send()).resolves.toBe(true);
  });
});
