import { z } from 'zod';
import { ApplicationStatus, JobType } from './application-tracker.enums';
import {
  applicationDataSchema,
  newApplicationSchema,
  statusChangeSchema,
} from './job-application.schema';

const REQUIRED = ['This field is required.'];
const NOT_IN_LIST = ['Choose a value from the list.'];
const INVALID_DATE = ['Enter a valid date.'];
const INVALID_TIME = ['Enter a valid time.'];
const WITHOUT_DATE = ['Enter a date for every interview.'];
const TOO_MANY = ['Add at most 20 interviews.'];
const INVALID_LINK = ['Enter a link that starts with http:// or https://.'];

const full = {
  company: 'Bluepeak',
  position: 'Developer',
  jobType: 'WORKING_STUDENT',
  status: 'INTERVIEW',
  applicationDate: '2026-12-01',
  interviewDates: [{ date: '2026-12-19', time: '10:00' }],
  deadline: '2026-12-31',
  link: 'https://bluepeak.example/jobs/1',
  location: 'Berlin',
  contactPerson: 'Ms Berger, hr@bluepeak.example',
  salary: 'about 2,500 € per month',
  documents: 'CV v3, cover letter',
};
const required = {
  company: 'Bluepeak',
  position: 'Developer',
  jobType: 'OTHER',
  applicationDate: '2026-12-01',
};
const NO_VALUES = [undefined, null, '', '  \t\n'];
const ALL_STATUSES = Object.values(ApplicationStatus);

function errorsOf(schema: z.ZodType, input: unknown): unknown {
  const result = schema.safeParse(input);
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

function errorsOfNew(changes: object): unknown {
  return errorsOf(newApplicationSchema, { ...required, ...changes });
}

describe('newApplicationSchema', () => {
  it('accepts all data', () => {
    expect(newApplicationSchema.parse(full)).toEqual(full);
  });

  it('accepts only the required data, with the status Applied', () => {
    expect(newApplicationSchema.parse(required)).toEqual({
      ...required,
      status: 'APPLIED',
      interviewDates: [],
      deadline: null,
      link: null,
      location: null,
      contactPerson: null,
      salary: null,
      documents: null,
    });
  });

  it('ignores unknown fields', () => {
    const body = { ...full, id: 7, trackerId: 8, progress: 100 };

    expect(newApplicationSchema.parse(body)).toEqual(full);
  });

  it.each([undefined, null, 'text', [], {}])(
    'reports every required field of the body %j',
    (body) => {
      expect(errorsOf(newApplicationSchema, body)).toEqual({
        company: REQUIRED,
        position: REQUIRED,
        jobType: REQUIRED,
        applicationDate: REQUIRED,
      });
    },
  );

  it('reports the errors of all fields together', () => {
    const body = {
      company: ' ',
      position: 'a'.repeat(201),
      jobType: 'HOBBY',
      status: 'OFFER',
      interviewDates: [{ time: '10:00' }],
      deadline: 'tomorrow',
      link: 'bluepeak.example',
      location: 'a'.repeat(201),
      contactPerson: 'a'.repeat(201),
      salary: 'a'.repeat(201),
      documents: 'a'.repeat(2001),
    };

    expect(errorsOf(newApplicationSchema, body)).toEqual({
      company: REQUIRED,
      position: ['Use at most 200 characters.'],
      jobType: NOT_IN_LIST,
      applicationDate: REQUIRED,
      interviewDates: WITHOUT_DATE,
      deadline: INVALID_DATE,
      link: INVALID_LINK,
      location: ['Use at most 200 characters.'],
      contactPerson: ['Use at most 200 characters.'],
      salary: ['Use at most 200 characters.'],
      documents: ['Use at most 2000 characters.'],
    });
  });

  it.each([
    { company: '' },
    { position: 'a'.repeat(201) },
    { jobType: 'HOBBY' },
    { deadline: '2101-01-01' },
    { link: 'bluepeak.example' },
    { interviewDates: [{}] },
  ])('also reports the missing application date next to %j', (wrong) => {
    expect(errorsOfNew({ ...wrong, applicationDate: null })).toEqual({
      [Object.keys(wrong)[0]]: [expect.any(String)],
      applicationDate: REQUIRED,
    });
  });

  describe('texts', () => {
    it.each(['company', 'position', 'jobType'])('%s is required', (field) => {
      for (const value of [...NO_VALUES, 5]) {
        expect(errorsOfNew({ [field]: value })).toEqual({
          [field]: REQUIRED,
        });
      }
    });

    it.each([
      'deadline',
      'link',
      'location',
      'contactPerson',
      'salary',
      'documents',
    ])('an empty %s becomes null', (field) => {
      for (const value of NO_VALUES) {
        expect(newApplicationSchema.parse({ ...full, [field]: value })).toEqual(
          { ...full, [field]: null },
        );
      }
    });

    it.each([
      ['company', 200],
      ['position', 200],
      ['location', 200],
      ['contactPerson', 200],
      ['salary', 200],
      ['documents', 2000],
    ])('%s has at most %i characters', (field, limit) => {
      for (const character of ['a', '😀']) {
        // The spaces around it do not count.
        const longest = ` ${character.repeat(limit)} `;
        expect(errorsOfNew({ [field]: longest })).toEqual({});
        expect(errorsOfNew({ [field]: character.repeat(limit + 1) })).toEqual({
          [field]: [`Use at most ${limit} characters.`],
        });
      }
    });

    it.each([
      'company',
      'position',
      'location',
      'contactPerson',
      'salary',
      'documents',
    ])('%s loses the spaces around it, but not inside', (field) => {
      const result = newApplicationSchema.parse({
        ...full,
        [field]: '  two  words ',
      });

      expect(result).toEqual({ ...full, [field]: 'two  words' });
    });

    it.each(['location', 'contactPerson', 'salary', 'documents'])(
      'refuses a %s that is no text',
      (field) => {
        expect(errorsOfNew({ [field]: 5 })).toHaveProperty(field);
      },
    );
  });

  describe('jobType and status', () => {
    it.each(Object.values(JobType))('accepts the job type %s', (jobType) => {
      expect(errorsOfNew({ jobType })).toEqual({});
    });

    it.each(ALL_STATUSES)('accepts the status %s', (status) => {
      expect(errorsOfNew({ status })).toEqual({});
    });

    it.each(['HOBBY', 'internship', 'Internship'])(
      'refuses the job type %s',
      (jobType) => {
        expect(errorsOfNew({ jobType })).toEqual({ jobType: NOT_IN_LIST });
      },
    );

    it.each(['GHOSTED', 'applied', 5])('refuses the status %s', (status) => {
      expect(errorsOfNew({ status })).toEqual({ status: NOT_IN_LIST });
    });

    it('reports only the status if it is unknown and the date is missing', () => {
      expect(errorsOfNew({ status: 'GHOSTED', applicationDate: null })).toEqual(
        { status: NOT_IN_LIST },
      );
    });

    it.each(NO_VALUES)('takes Applied for the status %j', (status) => {
      const result = newApplicationSchema.parse({ ...required, status });

      expect(result.status).toBe(ApplicationStatus.APPLIED);
    });
  });

  describe('link', () => {
    it.each(['http://a.example', 'https://a.example/?q=1#top'])(
      'accepts %s',
      (link) => {
        expect(errorsOfNew({ link })).toEqual({});
      },
    );

    it.each([
      'javascript:alert(1)',
      'bluepeak.example',
      'ftp://a.example',
      'see https://a.example',
      'javascript:alert(1)\nhttps://a.example',
      5,
    ])('refuses %j', (link) => {
      expect(errorsOfNew({ link })).toEqual({ link: INVALID_LINK });
    });

    it('has at most 2000 characters', () => {
      const longest = 'https://'.padEnd(2000, 'a');

      expect(errorsOfNew({ link: longest })).toEqual({});
      expect(errorsOfNew({ link: `${longest}a` })).toEqual({
        link: ['Use at most 2000 characters.'],
      });
    });
  });

  describe.each(['applicationDate', 'deadline'])('%s', (field) => {
    it.each(['1900-01-01', '2100-12-31', '2028-02-29', ' 2026-12-19 '])(
      'accepts "%s"',
      (date) => {
        const result = newApplicationSchema.parse({ ...full, [field]: date });

        expect(result).toEqual({ ...full, [field]: date.trim() });
      },
    );

    it.each([
      '2026-02-30',
      '2026-02-29',
      '2100-02-29',
      '1899-12-31',
      '2101-01-01',
      '2026-13-01',
      '2026-1-5',
      '19.12.2026',
      '2026-12-19T00:00:00Z',
      20261219,
    ])('refuses %j', (date) => {
      expect(errorsOfNew({ [field]: date })).toEqual({
        [field]: INVALID_DATE,
      });
    });
  });

  describe('interviewDates', () => {
    const date = '2026-12-19';

    it.each([...NO_VALUES, []])('takes an empty list for %j', (value) => {
      const result = newApplicationSchema.parse({
        ...full,
        interviewDates: value,
      });

      expect(result.interviewDates).toEqual([]);
    });

    it('sorts them by date and time, one without a time first', () => {
      const result = newApplicationSchema.parse({
        ...full,
        interviewDates: [
          { date: '2026-12-19', time: '10:00' },
          { date: '2027-01-02', time: '08:00' },
          { date: '2026-12-19', time: '09:30' },
          { date: '2026-12-19', time: null },
          { date: '2026-12-12' },
        ],
      });

      expect(result.interviewDates).toEqual([
        { date: '2026-12-12', time: null },
        { date: '2026-12-19', time: null },
        { date: '2026-12-19', time: '09:30' },
        { date: '2026-12-19', time: '10:00' },
        { date: '2027-01-02', time: '08:00' },
      ]);
    });

    it.each(NO_VALUES)('takes no time for %j', (time) => {
      const result = newApplicationSchema.parse({
        ...full,
        interviewDates: [{ date, time, place: 'Berlin' }],
      });

      expect(result.interviewDates).toEqual([{ date, time: null }]);
    });

    it.each(['00:00', '23:59'])('accepts the time %s', (time) => {
      expect(errorsOfNew({ interviewDates: [{ date, time }] })).toEqual({});
    });

    it.each(['24:00', '10:60', '9:00', '10:00:00', '10', 'noon', 10])(
      'refuses the time %j',
      (time) => {
        expect(errorsOfNew({ interviewDates: [{ date, time }] })).toEqual({
          interviewDates: INVALID_TIME,
        });
      },
    );

    it.each(['2026-02-30', '1899-12-31', '2101-01-01', 5])(
      'refuses the date %j',
      (wrong) => {
        expect(errorsOfNew({ interviewDates: [{ date: wrong }] })).toEqual({
          interviewDates: INVALID_DATE,
        });
      },
    );

    it.each([{ time: '10:00' }, { date: ' ', time: '10:00' }, {}, null, 'x'])(
      'refuses %j without a date',
      (interview) => {
        expect(errorsOfNew({ interviewDates: [interview] })).toEqual({
          interviewDates: WITHOUT_DATE,
        });
      },
    );

    it('has at most 20', () => {
      const twenty = Array.from({ length: 20 }, () => ({ date }));

      expect(errorsOfNew({ interviewDates: twenty })).toEqual({});
      expect(errorsOfNew({ interviewDates: [...twenty, { date }] })).toEqual({
        interviewDates: TOO_MANY,
      });
    });

    it('reports every problem once', () => {
      const interviewDates = [
        { time: '10:00' },
        { time: '24:00' },
        { date: '2026-02-30', time: '25:00' },
        { date: '2026-02-31' },
      ];

      expect(errorsOfNew({ interviewDates })).toEqual({
        interviewDates: [...WITHOUT_DATE, ...INVALID_TIME, ...INVALID_DATE],
      });
    });

    it.each([5, 'tomorrow', { date }])(
      'refuses %j, which is no list',
      (value) => {
        expect(errorsOfNew({ interviewDates: value })).toEqual({
          interviewDates: INVALID_DATE,
        });
      },
    );
  });

  it.each(ALL_STATUSES)('the date rule for the status %s', (status) => {
    const expected =
      status === ApplicationStatus.WISHLIST
        ? {}
        : { applicationDate: REQUIRED };

    for (const applicationDate of NO_VALUES) {
      expect(errorsOfNew({ status, applicationDate })).toEqual(expected);
    }
  });
});

describe('applicationDataSchema', () => {
  const { status: _, ...data } = full;

  it('ignores a status in the body', () => {
    const schema = applicationDataSchema(ApplicationStatus.APPLIED);

    expect(schema.parse(full)).toEqual(data);
    expect(schema.parse({ ...data, status: 'GHOSTED' })).toEqual(data);
  });

  it('has the same rules as for a new application', () => {
    const schema = applicationDataSchema(ApplicationStatus.APPLIED);

    expect(
      errorsOf(schema, {
        jobType: 'HOBBY',
        link: 'bluepeak.example',
        applicationDate: '2026-02-30',
      }),
    ).toEqual({
      company: REQUIRED,
      position: REQUIRED,
      jobType: NOT_IN_LIST,
      link: INVALID_LINK,
      applicationDate: INVALID_DATE,
    });
  });

  it.each([
    ['WISHLIST', false],
    ['APPLIED', true],
    ['INTERVIEW', true],
    ['OFFER', true],
    ['ACCEPTED', true],
    ['REJECTED', false],
    ['WITHDRAWN', false],
  ])('the date rule for the status %s', (status, needsDate) => {
    const schema = applicationDataSchema(status as ApplicationStatus);

    for (const applicationDate of NO_VALUES) {
      const body = { ...data, applicationDate };
      if (needsDate) {
        expect(errorsOf(schema, body)).toEqual({ applicationDate: REQUIRED });
      } else {
        expect(schema.parse(body)).toEqual({ ...data, applicationDate: null });
      }
    }
    expect(schema.parse(data)).toEqual(data);
    expect(errorsOf(schema, { ...data, applicationDate: 'x' })).toEqual({
      applicationDate: INVALID_DATE,
    });
  });
});

describe('statusChangeSchema', () => {
  const withoutDate = statusChangeSchema(false);
  const withDate = statusChangeSchema(true);
  const needDate = ['APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED'];

  it.each(needDate)('needs a date for %s if there is none', (status) => {
    for (const applicationDate of NO_VALUES) {
      expect(errorsOf(withoutDate, { status, applicationDate })).toEqual({
        applicationDate: REQUIRED,
      });
    }
    expect(
      errorsOf(withoutDate, { status, applicationDate: '2026-02-30' }),
    ).toEqual({ applicationDate: INVALID_DATE });
    expect(
      withoutDate.parse({ status, applicationDate: '2026-12-19' }),
    ).toEqual({ status, applicationDate: '2026-12-19' });
  });

  it.each(['WISHLIST', 'REJECTED', 'WITHDRAWN'])(
    'ignores the date for %s',
    (status) => {
      for (const applicationDate of [undefined, '2026-12-19', '2026-02-30']) {
        expect(withoutDate.parse({ status, applicationDate })).toEqual({
          status,
        });
      }
    },
  );

  it.each(ALL_STATUSES)(
    'ignores the date for %s if there is already one',
    (status) => {
      for (const applicationDate of [undefined, '2026-12-19', '2026-02-30']) {
        expect(withDate.parse({ status, applicationDate })).toEqual({ status });
      }
    },
  );

  it.each([undefined, null, 'text', {}, { status: ' ' }])(
    'needs a status in %j',
    (body) => {
      expect(errorsOf(withoutDate, body)).toEqual({ status: REQUIRED });
    },
  );

  it('refuses an unknown status', () => {
    expect(errorsOf(withoutDate, { status: 'GHOSTED' })).toEqual({
      status: NOT_IN_LIST,
    });
  });
});
