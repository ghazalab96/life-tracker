import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAccountAndToken1798641674986 implements MigrationInterface {
  name = 'CreateAccountAndToken1798641674986';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "token" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "account_id" integer NOT NULL, "value" character varying(64) NOT NULL, "type" character varying NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "used" boolean NOT NULL DEFAULT false, CONSTRAINT "PK_82fae97f905930df5d62a702fc9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_token_account_id" ON "token"  ("account_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_token_value" ON "token"  ("value") `,
    );
    // Changed by hand: "email_verified", "dark_mode" and "enabled_modules" are
    // NOT NULL. TypeORM generates every column of a child entity as nullable.
    await queryRunner.query(
      `CREATE TABLE "account" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "username" character varying(30) NOT NULL, "email" character varying(254) NOT NULL, "password_hash" character varying NOT NULL, "banned" boolean NOT NULL DEFAULT false, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "permissions" text array, "email_verified" boolean NOT NULL DEFAULT false, "dark_mode" boolean NOT NULL DEFAULT false, "enabled_modules" text array NOT NULL DEFAULT '{}', "pending_email" character varying(254), "role" character varying NOT NULL, CONSTRAINT "PK_54115ee388cdb6d86bb4bf5b2ea" PRIMARY KEY ("id"))`,
    );
    // Written by hand: TypeORM cannot generate an index on an expression.
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_account_username_lower" ON "account" (lower("username"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_account_email" ON "account"  ("email") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a9c1b5266d290363d11489339f" ON "account"  ("role") `,
    );
    await queryRunner.query(
      `ALTER TABLE "token" ADD CONSTRAINT "FK_6121d7a5eafbe71fba146a98fd3" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "token" DROP CONSTRAINT "FK_6121d7a5eafbe71fba146a98fd3"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a9c1b5266d290363d11489339f"`,
    );
    await queryRunner.query(`DROP INDEX "public"."UQ_account_email"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_account_username_lower"`);
    await queryRunner.query(`DROP TABLE "account"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_token_value"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_token_account_id"`);
    await queryRunner.query(`DROP TABLE "token"`);
  }
}
