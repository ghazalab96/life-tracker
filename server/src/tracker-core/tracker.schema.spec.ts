import { z } from 'zod';
import { TrackerType } from '../account/account.enums';
import type { Tracker } from './tracker.entity';
import { newTrackerSchema } from './tracker.schema';
import { TrackerTypes } from './tracker-types';

const valid = { type: 'APPLICATION', name: 'Job hunt' };

const REQUIRED = ['This field is required.'];
const TOO_LONG = ['Use at most 60 characters.'];
const NOT_IN_LIST = ['Choose a value from the list.'];

const trackerTypes = new TrackerTypes();
trackerTypes.register(TrackerType.APPLICATION, () => ({}) as Tracker);
const schema = newTrackerSchema(trackerTypes);

function errorsOf(input: unknown) {
  const result = schema.safeParse(input);
  return result.success ? {} : z.flattenError(result.error).fieldErrors;
}

describe('newTrackerSchema', () => {
  it('accepts valid input', () => {
    expect(schema.parse(valid)).toEqual(valid);
  });

  it('ignores unknown fields', () => {
    expect(schema.parse({ ...valid, id: 7, role: 'VIEWER' })).toEqual(valid);
  });

  it.each([undefined, null, 'text', [], {}])(
    'reports every missing field of the body %j',
    (body) => {
      expect(errorsOf(body)).toEqual({ type: REQUIRED, name: REQUIRED });
    },
  );

  it('reports the errors of both fields together', () => {
    expect(errorsOf({ type: 'GARDEN', name: 'a'.repeat(61) })).toEqual({
      type: NOT_IN_LIST,
      name: TOO_LONG,
    });
  });

  describe('name', () => {
    it.each([undefined, null, 5, '', '   ', '\t\n'])(
      'refuses %j as missing',
      (name) => {
        expect(errorsOf({ ...valid, name })).toEqual({ name: REQUIRED });
      },
    );

    it.each(['a', 'ä', '😀'])('has at most 60 characters "%s"', (character) => {
      expect(errorsOf({ ...valid, name: character.repeat(60) })).toEqual({});
      expect(errorsOf({ ...valid, name: character.repeat(61) })).toEqual({
        name: TOO_LONG,
      });
    });

    it('loses the spaces around it, but not inside', () => {
      const result = schema.parse({ ...valid, name: '  Job  hunt ' });

      expect(result.name).toBe('Job  hunt');
    });

    it('is measured after removing the spaces', () => {
      const name = ` ${'a'.repeat(60)} `;

      expect(errorsOf({ ...valid, name })).toEqual({});
    });
  });

  describe('type', () => {
    it.each([undefined, null, '', '  '])('refuses %j as missing', (type) => {
      expect(errorsOf({ ...valid, type })).toEqual({ type: REQUIRED });
    });

    it.each(['GARDEN', 'application'])('refuses the unknown %s', (type) => {
      expect(errorsOf({ ...valid, type })).toEqual({ type: NOT_IN_LIST });
    });

    it('refuses a known type that no module registered', () => {
      expect(errorsOf({ ...valid, type: TrackerType.CHORES })).toEqual({
        type: NOT_IN_LIST,
      });
    });
  });
});
