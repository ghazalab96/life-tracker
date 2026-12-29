import type { DataSourceOptions } from 'typeorm';
import type { Env } from '../config/env';

type DatabaseEnv = Pick<
  Env,
  'DB_HOST' | 'DB_PORT' | 'DB_NAME' | 'DB_USER' | 'DB_PASSWORD'
>;

/** Connection settings shared by the app, the TypeORM CLI and the e2e setup. */
export function databaseOptions(env: DatabaseEnv) {
  return {
    type: 'postgres',
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    username: env.DB_USER,
    password: env.DB_PASSWORD,
    // The schema changes only through migrations that someone runs on purpose.
    synchronize: false,
    migrationsRun: false,
  } satisfies DataSourceOptions;
}
