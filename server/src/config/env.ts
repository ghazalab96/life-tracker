import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parseEnv } from 'node:util';
import { z } from 'zod';

// The .env in the repository root. src/config and dist/config are equally
// deep, so the path is right for both the sources and the build.
export const ENV_FILE_PATH = resolve(__dirname, '../../../.env');

const port = z.coerce.number().int().min(1).max(65535);

export const envSchema = z.object({
  DB_HOST: z.string().min(1),
  DB_PORT: port,
  DB_NAME: z.string().min(1),
  DB_USER: z.string().min(1),
  DB_PASSWORD: z.string().min(1),
  APP_URL: z.url({ protocol: /^https?$/ }),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: port,
  SMTP_SECURE: z.enum(['true', 'false']).transform((value) => value === 'true'),
  // Must be set, but may be empty: Mailpit needs no login.
  SMTP_USER: z.string(),
  SMTP_PASSWORD: z.string(),
  MAIL_FROM: z.string().min(1),
});

export type Env = z.infer<typeof envSchema>;

/** Checks the variables and names every missing or invalid one. */
export function validateEnv(variables: Record<string, unknown>): Env {
  const result = envSchema.safeParse(variables);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `- ${issue.path.join('.')}: ${issue.message}`,
    );
    throw new Error(
      `Missing or invalid environment variables (see .env.example):\n${problems.join('\n')}`,
    );
  }
  return result.data;
}

/**
 * Reads the configuration without Nest, for the TypeORM CLI and the e2e setup.
 * As in the app, process variables win over the .env file.
 */
export function loadEnv(): Env {
  const fileVariables = existsSync(ENV_FILE_PATH)
    ? parseEnv(readFileSync(ENV_FILE_PATH, 'utf8'))
    : {};
  return validateEnv({ ...fileVariables, ...process.env });
}
