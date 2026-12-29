import { type Env, loadEnv } from '../../src/config/env';

/** The normal configuration, but with the <DB_NAME>_test database. */
export function loadTestEnv(): Env {
  const env = loadEnv();
  return { ...env, DB_NAME: `${env.DB_NAME}_test` };
}
