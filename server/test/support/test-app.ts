import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { EMAIL_SERVICE } from '../../src/email/email.service';
import { FakeEmailService } from './fake-email.service';

/**
 * Builds the whole app against the test database, with a `FakeEmailService`
 * (see `getFakeEmailService`). Close it after the tests.
 */
export async function createTestApp(): Promise<INestApplication<App>> {
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  })
    .overrideProvider(EMAIL_SERVICE)
    .useValue(new FakeEmailService())
    .compile();

  const app = moduleRef.createNestApplication<INestApplication<App>>();
  configureApp(app);
  await app.init();
  return app;
}

export function getFakeEmailService(app: INestApplication): FakeEmailService {
  return app.get<FakeEmailService>(EMAIL_SERVICE);
}

/** Empties every table except TypeORM's list of executed migrations. */
export async function truncateTables(app: INestApplication): Promise<void> {
  const dataSource = app.get(DataSource);
  const database = String(dataSource.options.database);
  if (!database.endsWith('_test')) {
    throw new Error(`Refusing to truncate "${database}": not a test database`);
  }

  const tables: { name: string }[] = await dataSource.query(
    `SELECT format('%I.%I', schemaname, tablename) AS name
     FROM pg_tables
     WHERE schemaname = 'public' AND tablename <> 'migrations'`,
  );
  if (tables.length > 0) {
    const names = tables.map((table) => table.name).join(', ');
    await dataSource.query(`TRUNCATE ${names} RESTART IDENTITY CASCADE`);
  }
}
