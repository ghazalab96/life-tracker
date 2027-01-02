import { z } from 'zod';
import { REQUIRED } from '../account/registration.schema';
import { CHOOSE_FROM_LIST } from '../tracker-core/tracker.schema';
import { ApplicationStatus, JobType } from './application-tracker.enums';
import type { Interview } from './job-application.entity';

const INVALID_DATE = 'Enter a valid date.';
const INVALID_TIME = 'Enter a valid time.';
const INTERVIEW_WITHOUT_DATE = 'Enter a date for every interview.';
const MAX_INTERVIEWS = 20;
const TOO_MANY_INTERVIEWS = `Add at most ${MAX_INTERVIEWS} interviews.`;
const INVALID_LINK = 'Enter a link that starts with http:// or https://.';
const SHORT_TEXT = 200;
const LONG_TEXT = 2000;

/** With these statuses a person has applied, so there is a date (FR 2.4). */
const NEEDS_DATE: ReadonlySet<ApplicationStatus> = new Set([
  ApplicationStatus.APPLIED,
  ApplicationStatus.INTERVIEW,
  ApplicationStatus.OFFER,
  ApplicationStatus.ACCEPTED,
]);

// `pipe` stops at the first broken rule, so a field shows one message. Only
// `interviewDates` can have several. Do not use `abort` for this: Zod would then
// skip the check of the application date in `newApplicationSchema`.

/** A missing body or one that is no object has none of the fields. */
function toObject(value: unknown): object {
  return value instanceof Object && !Array.isArray(value) ? value : {};
}

/** Removes spaces around a text. Every kind of "no value" becomes `null`. */
function clean(value: unknown): unknown {
  const text = typeof value === 'string' ? value.trim() : value;
  return text === undefined || text === '' ? null : text;
}

function optional<T extends z.ZodType>(schema: T) {
  return z.preprocess(clean, schema.nullable());
}

function text(maxLength: number, wrongType: string) {
  return (
    z
      .string({ error: wrongType })
      // Counts an emoji as one character, like varchar(n) does.
      .refine((value) => Array.from(value).length <= maxLength, {
        error: tooLong(maxLength),
      })
  );
}

function tooLong(maxLength: number): string {
  return `Use at most ${maxLength} characters.`;
}

function optionalText(maxLength: number) {
  return optional(text(maxLength, tooLong(maxLength)));
}

const requiredText = z.preprocess(clean, text(SHORT_TEXT, REQUIRED));

function requiredChoice<T extends Record<string, string>>(values: T) {
  return z.preprocess(
    clean,
    z
      .string({ error: REQUIRED })
      .pipe(z.enum(values, { error: CHOOSE_FROM_LIST })),
  );
}

/** A real day from 1900 to 2100, as `YYYY-MM-DD`. */
const day = z.iso.date({ error: INVALID_DATE }).pipe(
  z.string().refine((date) => date >= '1900-01-01' && date <= '2100-12-31', {
    error: INVALID_DATE,
  }),
);

const optionalDay = optional(day);

const requiredDay = z
  .preprocess(
    clean,
    // `null` is "no value"; everything else that is wrong is an invalid date.
    z.any().refine((date) => date !== null, { error: REQUIRED }),
  )
  .pipe(day);

/** `HH:MM` from 00:00 to 23:59. */
const timeOfDay = optional(
  z
    .string({ error: INVALID_TIME })
    .regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/, { error: INVALID_TIME }),
);

/** Reports each problem once, even if several interviews have it. */
const interviews = z
  .preprocess(
    (value) => clean(value) ?? [],
    z.array(z.unknown(), { error: INVALID_DATE }),
  )
  .transform((rows, context): Interview[] => {
    const problems = new Set<string>();
    const result: Interview[] = [];
    if (rows.length > MAX_INTERVIEWS) {
      problems.add(TOO_MANY_INTERVIEWS);
    }
    for (const row of rows) {
      const input = toObject(row) as { date?: unknown; time?: unknown };
      const date = optionalDay.safeParse(input.date);
      const time = timeOfDay.safeParse(input.time);
      if (!date.success) {
        problems.add(INVALID_DATE);
      } else if (date.data === null) {
        problems.add(INTERVIEW_WITHOUT_DATE);
      }
      if (!time.success) {
        problems.add(INVALID_TIME);
      }
      if (date.success && date.data !== null && time.success) {
        result.push({ date: date.data, time: time.data });
      }
    }
    for (const message of problems) {
      context.addIssue({ code: 'custom', message });
    }
    return result.sort(byDateAndTime);
  });

/** On the same day, an interview without a time comes first. */
function byDateAndTime(a: Interview, b: Interview): number {
  const first = `${a.date} ${a.time ?? ''}`;
  const second = `${b.date} ${b.time ?? ''}`;
  if (first === second) {
    return 0;
  }
  return first < second ? -1 : 1;
}

/** Everything except the application date and the status. */
const commonFields = {
  company: requiredText,
  position: requiredText,
  jobType: requiredChoice(JobType),
  interviewDates: interviews,
  deadline: optionalDay,
  link: optional(
    text(LONG_TEXT, INVALID_LINK).pipe(
      z.string().regex(/^https?:\/\//, { error: INVALID_LINK }),
    ),
  ),
  location: optionalText(SHORT_TEXT),
  contactPerson: optionalText(SHORT_TEXT),
  salary: optionalText(SHORT_TEXT),
  documents: optionalText(LONG_TEXT),
};

/**
 * The body of a new application. Without a status it is Applied. Only Wishlist
 * needs no application date.
 */
export const newApplicationSchema = z.preprocess(
  toObject,
  z
    .object({
      ...commonFields,
      status: optional(
        z.enum(ApplicationStatus, { error: CHOOSE_FROM_LIST }),
      ).transform((status) => status ?? ApplicationStatus.APPLIED),
      applicationDate: optionalDay,
    })
    .refine(
      ({ status, applicationDate }) =>
        applicationDate !== null ||
        status === ApplicationStatus.WISHLIST ||
        // Already has its own message. Nobody knows if it needs a date.
        !Object.values(ApplicationStatus).includes(status),
      {
        error: REQUIRED,
        path: ['applicationDate'],
        // Zod skips this check when a field is invalid, but all problems must
        // be reported at once. So the values can be of any type here.
        when: () => true,
      },
    ),
);

/**
 * The body for editing an application with this status. A status in the body is
 * ignored.
 */
export function applicationDataSchema(status: ApplicationStatus) {
  return z.preprocess(
    toObject,
    z.object({
      ...commonFields,
      applicationDate: NEEDS_DATE.has(status) ? requiredDay : optionalDay,
    }),
  );
}

/**
 * The body for changing the status. The result has an `applicationDate` only if
 * it must be saved: the application has none yet and the new status needs one.
 * In every other case the date in the body is ignored.
 */
export function statusChangeSchema(hasApplicationDate: boolean) {
  return z.preprocess(
    toObject,
    z
      .object({
        status: requiredChoice(ApplicationStatus),
        applicationDate: z.unknown().optional(),
      })
      .transform(
        (
          { status, applicationDate },
          context,
        ): { status: ApplicationStatus; applicationDate?: string } => {
          if (hasApplicationDate || !NEEDS_DATE.has(status)) {
            return { status };
          }
          const date = requiredDay.safeParse(applicationDate);
          if (!date.success) {
            context.addIssue({
              code: 'custom',
              message: date.error.issues[0].message,
              path: ['applicationDate'],
            });
            return z.NEVER;
          }
          return { status, applicationDate: date.data };
        },
      ),
  );
}

export type NewApplication = z.infer<typeof newApplicationSchema>;
export type ApplicationData = z.infer<ReturnType<typeof applicationDataSchema>>;
