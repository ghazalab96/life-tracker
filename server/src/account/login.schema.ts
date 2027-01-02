import { z } from 'zod';
import { REQUIRED } from './registration.schema';

/** The body of a login. The password is never trimmed or changed. */
export const loginSchema = z.preprocess(
  // A missing body or one that is no object has none of the fields.
  (body) => (body instanceof Object && !Array.isArray(body) ? body : {}),
  z.object({
    nameOrEmail: z
      .string({ error: REQUIRED })
      .trim()
      .min(1, { error: REQUIRED }),
    password: z.string({ error: REQUIRED }).min(1, { error: REQUIRED }),
  }),
);
