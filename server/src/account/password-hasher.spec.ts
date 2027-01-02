import {
  DUMMY_PASSWORD_HASH,
  hashPassword,
  verifyPassword,
} from './password-hasher';

describe('password hasher', () => {
  const password = 'pä$$ w0rd';
  let stored: string;

  beforeAll(async () => {
    stored = await hashPassword(password);
  });

  it('accepts the right password', async () => {
    await expect(verifyPassword(password, stored)).resolves.toBe(true);
  });

  it.each(['pä$$ w0rD', 'pä$$ w0rd ', ''])(
    'refuses the wrong password "%s"',
    async (wrong) => {
      await expect(verifyPassword(wrong, stored)).resolves.toBe(false);
    },
  );

  it('gives two different hashes for the same password', async () => {
    await expect(hashPassword(password)).resolves.not.toBe(stored);
  });

  it('stores the parameters, a 16-byte salt and a 32-byte key, not the password', () => {
    const [name, log2N, r, p, salt, key] = stored.split('$');

    expect([name, log2N, r, p]).toEqual(['scrypt', '17', '8', '1']);
    expect(Buffer.from(salt, 'base64')).toHaveLength(16);
    expect(Buffer.from(key, 'base64')).toHaveLength(32);
    expect(stored).not.toContain(password);
  });

  it('still checks a hash made with other parameters', async () => {
    // Test vector from RFC 7914: N = 1024, r = 8, p = 16.
    const salt = Buffer.from('NaCl').toString('base64');
    const key = Buffer.from(
      'fdbabe1c9d3472007856e7190d01e9fe7c6ad7cbc8237830e77376634b373162' +
        '2eaf30d92e22a3886ff109279d9830dac727afb94a83ee6d8360cbdfa2cc0640',
      'hex',
    ).toString('base64');

    await expect(
      verifyPassword('password', `scrypt$10$8$16$${salt}$${key}`),
    ).resolves.toBe(true);
  });

  it('has a dummy hash with the same settings as a real one', async () => {
    const shape = (hash: string) => {
      const [name, log2N, r, p, salt, key] = hash.split('$');
      return [name, log2N, r, p, salt.length, key.length];
    };

    expect(shape(DUMMY_PASSWORD_HASH)).toEqual(shape(stored));
    await expect(verifyPassword(password, DUMMY_PASSWORD_HASH)).resolves.toBe(
      false,
    );
  });

  it('refuses a stored value it does not understand', async () => {
    await expect(verifyPassword(password, 'plain')).rejects.toThrow(
      'unknown format',
    );
  });
});
