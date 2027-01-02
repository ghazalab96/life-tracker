import { z } from 'zod';
import { TrackerType } from '../account/account.enums';
import { REQUIRED } from '../account/registration.schema';
import type { TrackerTypes } from './tracker-types';

export const CHOOSE_FROM_LIST = 'Choose a value from the list.';
const NAME_MAX_LENGTH = 60;
const NAME_TOO_LONG = `Use at most ${NAME_MAX_LENGTH} characters.`;

/**
 * The body of a new tracker. Needs the list of kinds, because a kind that no
 * module registered is refused like an unknown one.
 */
export function newTrackerSchema(trackerTypes: Pick<TrackerTypes, 'has'>) {
  return z.preprocess(
    // A missing body or one that is no object has none of the fields.
    (body) => (body instanceof Object && !Array.isArray(body) ? body : {}),
    z.object({
      // `abort` stops at the first broken rule, so a field shows one message.
      type: z
        .string({ error: REQUIRED })
        .trim()
        .min(1, { error: REQUIRED, abort: true })
        .pipe(z.enum(TrackerType, { error: CHOOSE_FROM_LIST }))
        .refine((type) => trackerTypes.has(type), { error: CHOOSE_FROM_LIST }),
      name: z
        .string({ error: REQUIRED })
        .trim()
        .min(1, { error: REQUIRED, abort: true })
        // Counts an emoji as one character, like varchar(60) does.
        .refine((name) => Array.from(name).length <= NAME_MAX_LENGTH, {
          error: NAME_TOO_LONG,
        }),
    }),
  );
}
