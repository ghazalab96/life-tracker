import {
  randomBytes,
  scrypt,
  type ScryptOptions,
  timingSafeEqual,
} from 'node:crypto';

// The OWASP minimum for scrypt. To raise it later, change these values: each
// stored hash names its own parameters, so older hashes still check.
const LOG2_N = 17;
const R = 8;
const P = 1;
const SALT_BYTES = 16;
const KEY_BYTES = 32;

/**
 * Belongs to no password. Checking it takes as long as checking a real hash,
 * so a login does not reveal through its time that an account is unknown.
 */
export const DUMMY_PASSWORD_HASH = formatHash(
  Buffer.alloc(SALT_BYTES),
  Buffer.alloc(KEY_BYTES),
);

/** Returns `scrypt$<log2 N>$<r>$<p>$<salt base64>$<hash base64>`. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(SALT_BYTES);
  const key = await deriveKey(password, salt, KEY_BYTES, LOG2_N, R, P);
  return formatHash(salt, key);
}

/** Compares a password with a string made by `hashPassword`. */
export async function verifyPassword(
  password: string,
  stored: string,
): Promise<boolean> {
  const match = /^scrypt\$(\d+)\$(\d+)\$(\d+)\$([^$]+)\$([^$]+)$/.exec(stored);
  if (!match) {
    throw new Error('The stored password hash has an unknown format');
  }
  const [, log2N, r, p, salt, hash] = match;
  const expected = Buffer.from(hash, 'base64');
  const actual = await deriveKey(
    password,
    Buffer.from(salt, 'base64'),
    expected.length,
    Number(log2N),
    Number(r),
    Number(p),
  );
  return timingSafeEqual(actual, expected);
}

function formatHash(salt: Buffer, key: Buffer): string {
  return [
    'scrypt',
    LOG2_N,
    R,
    P,
    salt.toString('base64'),
    key.toString('base64'),
  ].join('$');
}

function deriveKey(
  password: string,
  salt: Buffer,
  length: number,
  log2N: number,
  r: number,
  p: number,
): Promise<Buffer> {
  const N = 2 ** log2N;
  // scrypt needs a little more than 128 * N * r bytes; Node allows only 32 MiB
  // by default.
  const options: ScryptOptions = { N, r, p, maxmem: 256 * N * r };
  return new Promise((resolve, reject) => {
    scrypt(password, salt, length, options, (error, key) => {
      if (error) {
        reject(error);
      } else {
        resolve(key);
      }
    });
  });
}
