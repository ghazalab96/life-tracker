import type { INestApplication } from '@nestjs/common';

/** Settings that main.ts and the e2e tests must share. */
export function configureApp(app: INestApplication): void {
  app.setGlobalPrefix('api');
}
