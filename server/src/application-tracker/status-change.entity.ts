import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { ApplicationStatus } from './application-tracker.enums';
import { JobApplication } from './job-application.entity';

/** One entry in the status history of an application. Never changed. */
@Entity('status_change')
@Check(
  'CHK_status_change_status',
  `"status" IN ('WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED', 'REJECTED', 'WITHDRAWN')`,
)
export class StatusChange {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
  })
  id: number;

  @Index('IDX_status_change_application_id')
  @Column({ name: 'application_id', type: 'integer' })
  applicationId: number;

  @ManyToOne(() => JobApplication, (application) => application.statusHistory, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'application_id' })
  application: Relation<JobApplication>;

  @Column({ type: 'varchar' })
  status: ApplicationStatus;

  @Column({ name: 'changed_at', type: 'timestamptz' })
  changedAt: Date;
}
