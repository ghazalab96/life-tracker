/** The largest value of the type integer in PostgreSQL. */
const MAX_ID = 2_147_483_647;

/**
 * Reads an id from the address. Returns `undefined` for everything that cannot
 * be an id, so the caller can answer `not_found` without asking the database.
 */
export function parseId(text: unknown): number | undefined {
  if (typeof text !== 'string' || !/^[1-9][0-9]*$/.test(text)) {
    return undefined;
  }
  const id = Number(text);
  return id <= MAX_ID ? id : undefined;
}
