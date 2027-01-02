import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateJobApplicationAndStatusChange1798903405131 implements MigrationInterface {
  name = 'CreateJobApplicationAndStatusChange1798903405131';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "status_change" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "application_id" integer NOT NULL, "status" character varying NOT NULL, "changed_at" TIMESTAMP WITH TIME ZONE NOT NULL, CONSTRAINT "CHK_status_change_status" CHECK ("status" IN ('WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED', 'REJECTED', 'WITHDRAWN')), CONSTRAINT "PK_c24e2142db7320c7da70a806f45" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_status_change_application_id" ON "status_change"  ("application_id") `,
    );
    await queryRunner.query(
      `CREATE TABLE "job_application" ("id" integer GENERATED ALWAYS AS IDENTITY NOT NULL, "tracker_id" integer NOT NULL, "company" character varying(200) NOT NULL, "position" character varying(200) NOT NULL, "job_type" character varying NOT NULL, "status" character varying NOT NULL, "application_date" date, "deadline" date, "interview_dates" jsonb NOT NULL DEFAULT '[]', "location" character varying(200), "contact_person" character varying(200), "salary" character varying(200), "link" character varying(2000), "documents" character varying(2000), CONSTRAINT "CHK_job_application_status" CHECK ("status" IN ('WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED', 'REJECTED', 'WITHDRAWN')), CONSTRAINT "CHK_job_application_job_type" CHECK ("job_type" IN ('INTERNSHIP', 'WORKING_STUDENT', 'PART_TIME', 'FULL_TIME', 'FREELANCE', 'OTHER')), CONSTRAINT "PK_c0b8f6b6341802967369b5d70f5" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_job_application_tracker_id" ON "job_application"  ("tracker_id") `,
    );
    // Changed by hand: TypeORM also generated DROP NOT NULL for three columns
    // of "account" (see user.entity.ts). Those lines were deleted.
    await queryRunner.query(
      `ALTER TABLE "status_change" ADD CONSTRAINT "FK_d09964670dd659c99d52c26af48" FOREIGN KEY ("application_id") REFERENCES "job_application"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "job_application" ADD CONSTRAINT "FK_0a6e862f7779ff75bd373d2e507" FOREIGN KEY ("tracker_id") REFERENCES "tracker"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "job_application" DROP CONSTRAINT "FK_0a6e862f7779ff75bd373d2e507"`,
    );
    await queryRunner.query(
      `ALTER TABLE "status_change" DROP CONSTRAINT "FK_d09964670dd659c99d52c26af48"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_job_application_tracker_id"`,
    );
    await queryRunner.query(`DROP TABLE "job_application"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_status_change_application_id"`,
    );
    await queryRunner.query(`DROP TABLE "status_change"`);
  }
}
