import { join } from 'node:path';
import { DataSource } from 'typeorm';
import type { Env } from '../config/env';
import { databaseOptions } from './database-options';

/** A DataSource that knows all entities and migrations. */
export function createMigrationDataSource(env: Env): DataSource {
  return new DataSource({
    ...databaseOptions(env),
    entities: [join(__dirname, '../**/*.entity.{ts,js}')],
    migrations: [join(__dirname, 'migrations/*.{ts,js}')],
  });
}
