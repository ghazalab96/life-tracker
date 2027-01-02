import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource, type EntityManager } from 'typeorm';
import type { ApplicationTracker } from './application-tracker.entity';
import { JobApplication } from './job-application.entity';
import {
  applicationDataSchema,
  type NewApplication,
  statusChangeSchema,
} from './job-application.schema';
import { parseInput } from './parse-input';
import { StatusChange } from './status-change.entity';

/**
 * The applications of a tracker. Every method gets the tracker that
 * `@TrackerAccess` checked and searches only in it. The tracker itself is never
 * saved here, because only one of its memberships is loaded.
 */
@Injectable()
export class JobApplicationService {
  constructor(private readonly dataSource: DataSource) {}

  /** Adds an application, with the first entry of its history. */
  addApplication(
    tracker: ApplicationTracker,
    { status, ...data }: NewApplication,
  ): Promise<JobApplication> {
    const applications = this.dataSource.getRepository(JobApplication);
    const application = applications.create({
      ...data,
      trackerId: tracker.id,
    });
    application.changeStatus(status);
    // Saves the history too, in one transaction.
    return applications.save(application);
  }

  /**
   * All applications, newest first, each with its history. Only the data of the
   * list is loaded.
   */
  async getApplications(
    tracker: ApplicationTracker,
  ): Promise<JobApplication[]> {
    const applications = await this.dataSource
      .getRepository(JobApplication)
      .find({
        select: {
          id: true,
          company: true,
          position: true,
          jobType: true,
          status: true,
        },
        where: { trackerId: tracker.id },
        order: { id: 'DESC' },
      });
    // One query for all histories, not one per application (NFR-01).
    const changes = await this.dataSource.getRepository(StatusChange).find({
      where: { application: { trackerId: tracker.id } },
      order: { id: 'ASC' },
    });

    const byId = new Map<number, JobApplication>();
    for (const application of applications) {
      application.statusHistory = [];
      byId.set(application.id, application);
    }
    for (const change of changes) {
      byId.get(change.applicationId)?.statusHistory.push(change);
    }
    return applications;
  }

  /** The application with its history. Answers 404 if this tracker has none. */
  getApplication(
    tracker: ApplicationTracker,
    id: number,
  ): Promise<JobApplication> {
    return this.findApplication(this.dataSource.manager, tracker, id);
  }

  /**
   * Replaces all data except the status. Checks the body here, because the
   * status of the application decides if it needs a date.
   */
  editApplication(
    tracker: ApplicationTracker,
    id: number,
    body: unknown,
  ): Promise<JobApplication> {
    return this.changeApplication(tracker, id, (application) => {
      const schema = applicationDataSchema(application.status);
      Object.assign(application, parseInput(schema, body));
    });
  }

  /**
   * Changes the status and adds it to the history. Checks the body here,
   * because it needs a date only if the application has none.
   */
  changeStatus(
    tracker: ApplicationTracker,
    id: number,
    body: unknown,
  ): Promise<JobApplication> {
    return this.changeApplication(tracker, id, (application) => {
      const schema = statusChangeSchema(application.applicationDate !== null);
      const { status, applicationDate } = parseInput(schema, body);
      application.changeStatus(status);
      if (applicationDate !== undefined) {
        application.applicationDate = applicationDate;
      }
    });
  }

  /** Deletes the application for good. The database deletes its history too. */
  async deleteApplication(
    tracker: ApplicationTracker,
    id: number,
  ): Promise<void> {
    const { affected } = await this.dataSource
      .getRepository(JobApplication)
      .delete({ id, trackerId: tracker.id });
    if (!affected) {
      throw notFound();
    }
  }

  /**
   * Loads the application, changes it and saves it. Other changes of the same
   * application wait until this one ends. If `change` throws, nothing is saved.
   */
  private changeApplication(
    tracker: ApplicationTracker,
    id: number,
    change: (application: JobApplication) => void,
  ): Promise<JobApplication> {
    return this.dataSource.transaction(async (manager) => {
      // Locked without the history, because PostgreSQL cannot lock an outer
      // join. Everything is read after that, so it is up to date.
      await manager.findOne(JobApplication, {
        select: { id: true },
        where: { id, trackerId: tracker.id },
        lock: { mode: 'pessimistic_write' },
      });
      const application = await this.findApplication(manager, tracker, id);
      change(application);
      return manager.save(application);
    });
  }

  private async findApplication(
    manager: EntityManager,
    tracker: ApplicationTracker,
    id: number,
  ): Promise<JobApplication> {
    const application = await manager.findOne(JobApplication, {
      where: { id, trackerId: tracker.id },
      relations: { statusHistory: true },
      order: { statusHistory: { id: 'ASC' } },
    });
    if (!application) {
      throw notFound();
    }
    return application;
  }
}

function notFound(): NotFoundException {
  return new NotFoundException({ error: 'not_found' });
}
