import { loadEnv } from '../config/env';
import { createMigrationDataSource } from './migration-data-source';

// Used by the TypeORM CLI (the migration:* scripts). The CLI expects this file
// to export exactly one DataSource.
export default createMigrationDataSource(loadEnv());
