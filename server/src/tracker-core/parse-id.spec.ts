import { parseId } from './parse-id';

describe('parseId', () => {
  it.each([
    ['1', 1],
    ['42', 42],
    ['2147483647', 2147483647],
  ])('reads "%s"', (text, id) => {
    expect(parseId(text)).toBe(id);
  });

  it.each([
    undefined,
    '',
    'abc',
    '1abc',
    ' 1',
    '0',
    '01',
    '-1',
    '1.5',
    '1e3',
    '0x1',
    '2147483648',
    '9'.repeat(400),
  ])('refuses %j', (text) => {
    expect(parseId(text)).toBeUndefined();
  });
});
