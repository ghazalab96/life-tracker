import { Client, escapeIdentifier } from 'pg';
import { loadEnv } from '../../src/config/env';
import { createMigrationDataSource } from '../../src/database/migration-data-source';
import { loadTestEnv } from './test-env';

/** Runs once before all e2e tests: prepares the test database. */
export default async function globalSetup(): Promise<void> {
  const testEnv = loadTestEnv();
  await createDatabaseIfMissing(testEnv.DB_NAME);

  const dataSource = createMigrationDataSource(testEnv);
  await dataSource.initialize();
  try {
    await dataSource.runMigrations();
  } finally {
    await dataSource.destroy();
  }
}

async function createDatabaseIfMissing(name: string): Promise<void> {
  const env = loadEnv();
  const client = new Client({
    host: env.DB_HOST,
    port: env.DB_PORT,
    database: env.DB_NAME,
    user: env.DB_USER,
    password: env.DB_PASSWORD,
  });
  await client.connect();
  try {
    const { rowCount } = await client.query(
      'SELECT 1 FROM pg_database WHERE datname = $1',
      [name],
    );
    if (!rowCount) {
      await client.query(`CREATE DATABASE ${escapeIdentifier(name)}`);
    }
  } finally {
    await client.end();
  }
}
