import { loadTestEnv } from './test-env';

// Jest runs this before each e2e test file is loaded. AppModule reads its
// configuration on import, and process variables win over the .env file, so
// the app under test connects to the test database.
process.env.DB_NAME = loadTestEnv().DB_NAME;
