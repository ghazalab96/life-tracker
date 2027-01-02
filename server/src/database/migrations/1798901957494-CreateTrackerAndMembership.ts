import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateTrackerAndMembership1798901957494 implements MigrationInterface {
  name = 'CreateTrackerAndMembership1798901957494';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "membership" ("tracker_id" integer NOT NULL, "user_id" integer NOT NULL, "role" character varying NOT NULL, CONSTRAINT "CHK_membership_role" CHECK ("role" IN ('OWNER', 'EDITOR', 'VIEWER')), CONSTRAINT "PK_daa04dad83e31223f37e870f46c" PRIMARY KEY ("tracker_id", "user_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_membership_user_id" ON "membership"  ("user_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "tracker" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "name" character varying(60) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "type" character varying NOT NULL, CONSTRAINT "PK_83bc756baca3e744e999194bd51" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c10b24893dca857b096fe55260" ON "tracker"  ("type") `,
    );
    // Changed by hand: TypeORM also generated DROP NOT NULL for three columns
    // of "account" (see user.entity.ts). Those lines were deleted.
    await queryRunner.query(
      `ALTER TABLE "membership" ADD CONSTRAINT "FK_37ea620121dac26f5ccdfedd63a" FOREIGN KEY ("tracker_id") REFERENCES "tracker"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "membership" ADD CONSTRAINT "FK_e9c72e8d29784031c96f5c6af8d" FOREIGN KEY ("user_id") REFERENCES "account"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "membership" DROP CONSTRAINT "FK_e9c72e8d29784031c96f5c6af8d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "membership" DROP CONSTRAINT "FK_37ea620121dac26f5ccdfedd63a"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c10b24893dca857b096fe55260"`,
    );
    await queryRunner.query(`DROP TABLE "tracker"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_membership_user_id"`);
    await queryRunner.query(`DROP TABLE "membership"`);
  }
}
