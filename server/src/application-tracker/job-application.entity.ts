import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { ApplicationTracker } from './application-tracker.entity';
import { ApplicationStatus, JobType } from './application-tracker.enums';
import { StatusChange } from './status-change.entity';

/** An interview, in the local time that the person typed. */
export type Interview = {
  /** `YYYY-MM-DD` */
  date: string;
  /** `HH:MM` */
  time: string | null;
};

/** Rejected and Withdrawn are missing: they keep the progress before them. */
const PROGRESS: Partial<Record<ApplicationStatus, number>> = {
  [ApplicationStatus.WISHLIST]: 0,
  [ApplicationStatus.APPLIED]: 25,
  [ApplicationStatus.INTERVIEW]: 50,
  [ApplicationStatus.OFFER]: 75,
  [ApplicationStatus.ACCEPTED]: 100,
};
const PROGRESS_WITHOUT_STEP = 25;

/** A job application. Its dates are texts, because a day has no time zone. */
@Entity('job_application')
@Check(
  'CHK_job_application_job_type',
  `"job_type" IN ('INTERNSHIP', 'WORKING_STUDENT', 'PART_TIME', 'FULL_TIME', 'FREELANCE', 'OTHER')`,
)
@Check(
  'CHK_job_application_status',
  `"status" IN ('WISHLIST', 'APPLIED', 'INTERVIEW', 'OFFER', 'ACCEPTED', 'REJECTED', 'WITHDRAWN')`,
)
export class JobApplication {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
  })
  id: number;

  @Index('IDX_job_application_tracker_id')
  @Column({ name: 'tracker_id', type: 'integer' })
  trackerId: number;

  @ManyToOne(() => ApplicationTracker, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'tracker_id' })
  tracker: Relation<ApplicationTracker>;

  @Column({ type: 'varchar', length: 200 })
  company: string;

  @Column({ type: 'varchar', length: 200 })
  position: string;

  @Column({ name: 'job_type', type: 'varchar' })
  jobType: JobType;

  /** Only `changeStatus` writes it, so it always fits the history. */
  @Column({ type: 'varchar' })
  status: ApplicationStatus;

  /** `YYYY-MM-DD` */
  @Column({ name: 'application_date', type: 'date', nullable: true })
  applicationDate: string | null;

  /** `YYYY-MM-DD` */
  @Column({ type: 'date', nullable: true })
  deadline: string | null;

  /** Sorted by date and time; `job-application.schema.ts` does this. */
  @Column({ name: 'interview_dates', type: 'jsonb', default: () => "'[]'" })
  interviewDates: Interview[];

  @Column({ type: 'varchar', length: 200, nullable: true })
  location: string | null;

  @Column({
    name: 'contact_person',
    type: 'varchar',
    length: 200,
    nullable: true,
  })
  contactPerson: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  salary: string | null;

  @Column({ type: 'varchar', length: 2000, nullable: true })
  link: string | null;

  /** Names or a short note, never files (FR 2.7). */
  @Column({ type: 'varchar', length: 2000, nullable: true })
  documents: string | null;

  /**
   * Oldest first. Only there if it was loaded; load it ordered by `id`. New
   * entries are saved with the application.
   */
  @OneToMany(() => StatusChange, (change) => change.application, {
    cascade: ['insert'],
  })
  statusHistory: Relation<StatusChange[]>;

  /**
   * Sets the status and adds it to the history; the caller saves it. The same
   * status again changes nothing. A saved application needs its history loaded.
   */
  changeStatus(status: ApplicationStatus): void {
    if (status === this.status) {
      return;
    }
    if (this.status === undefined) {
      // A new application. This is the first entry of its history.
      this.statusHistory = [];
    }
    const change = new StatusChange();
    change.status = status;
    change.changedAt = new Date();
    this.statusHistory.push(change);
    this.status = status;
  }

  /** The progress in percent (FR 2.12). Needs the loaded history. */
  getProgress(): number {
    const lastStep = this.statusHistory.findLast(
      (change) => PROGRESS[change.status] !== undefined,
    );
    return (lastStep && PROGRESS[lastStep.status]) ?? PROGRESS_WITHOUT_STEP;
  }
}
