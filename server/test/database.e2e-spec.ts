import type { INestApplication } from '@nestjs/common';
import { DataSource } from 'typeorm';
import { createTestApp, truncateTables } from './support/test-app';

describe('Database (e2e)', () => {
  let app: INestApplication;
  let dataSource: DataSource;

  beforeAll(async () => {
    app = await createTestApp();
    dataSource = app.get(DataSource);
  });

  afterAll(async () => {
    await app?.close();
  });

  it("runs SELECT 1 through the app's DataSource", async () => {
    await expect(dataSource.query('SELECT 1 AS one')).resolves.toEqual([
      { one: 1 },
    ]);
  });

  it('uses the test database', async () => {
    const [{ name }] = await dataSource.query(
      'SELECT current_database() AS name',
    );

    expect(name).toMatch(/_test$/);
  });

  it('never changes the schema on its own', () => {
    expect(dataSource.options).toMatchObject({
      synchronize: false,
      migrationsRun: false,
    });
  });

  it('truncateTables empties tables and restarts their ids', async () => {
    await dataSource.query('DROP TABLE IF EXISTS truncate_check');
    await dataSource.query(
      'CREATE TABLE truncate_check (id integer GENERATED ALWAYS AS IDENTITY, name text)',
    );
    try {
      await dataSource.query(
        "INSERT INTO truncate_check (name) VALUES ('a'), ('b')",
      );

      await truncateTables(app);
      await dataSource.query("INSERT INTO truncate_check (name) VALUES ('c')");

      await expect(
        dataSource.query('SELECT id, name FROM truncate_check'),
      ).resolves.toEqual([{ id: 1, name: 'c' }]);
    } finally {
      await dataSource.query('DROP TABLE truncate_check');
    }
  });
});
