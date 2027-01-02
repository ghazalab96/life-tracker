import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateSession1798894654183 implements MigrationInterface {
  name = 'CreateSession1798894654183';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "session" ("id" character varying(64) NOT NULL, "account_id" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL, "last_active_at" TIMESTAMP WITH TIME ZONE NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "PK_f55da76ac1c3ac420f444d2ff11" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_session_account_id" ON "session"  ("account_id") `,
    );
    // Changed by hand: TypeORM also generated DROP NOT NULL for three columns
    // of "account" (see user.entity.ts). Those lines were deleted.
    await queryRunner.query(
      `ALTER TABLE "session" ADD CONSTRAINT "FK_fae5a6b4a57f098e9af8520d499" FOREIGN KEY ("account_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "session" DROP CONSTRAINT "FK_fae5a6b4a57f098e9af8520d499"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_session_account_id"`);
    await queryRunner.query(`DROP TABLE "session"`);
  }
}
