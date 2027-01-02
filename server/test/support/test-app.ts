import type { INestApplication, Type } from '@nestjs/common';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../../src/app.module';
import { configureApp } from '../../src/configure-app';
import { EMAIL_SERVICE } from '../../src/email/email.service';
import { FakeEmailService } from './fake-email.service';

/** Replaces the counters of the rate limits and never refuses a request. */
const noRateLimits: ThrottlerStorage = {
  increment: () =>
    Promise.resolve({
      totalHits: 1,
      timeToExpire: 0,
      isBlocked: false,
      timeToBlockExpire: 0,
    }),
};

/**
 * Builds the whole app against the test database, with a `FakeEmailService`
 * (see `getFakeEmailService`). Close it after the tests.
 *
 * All tests send from one IP address, so the rate limits are off unless
 * `rateLimits` is true. `modules` are added to the app, for example one with a
 * controller that only a test needs.
 */
export async function createTestApp({
  rateLimits = false,
  modules = [],
}: { rateLimits?: boolean; modules?: Type[] } = {}): Promise<
  NestExpressApplication<App>
> {
  const builder = Test.createTestingModule({
    imports: [AppModule, ...modules],
  })
    .overrideProvider(EMAIL_SERVICE)
    .useValue(new FakeEmailService());
  if (!rateLimits) {
    builder.overrideProvider(ThrottlerStorage).useValue(noRateLimits);
  }
  const moduleRef = await builder.compile();

  const app = moduleRef.createNestApplication<NestExpressApplication<App>>();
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
