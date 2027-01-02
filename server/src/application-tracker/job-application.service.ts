import { Injectable, NotFoundException } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { ApplicationTracker } from './application-tracker.entity';
import { JobApplication } from './job-application.entity';
import type { NewApplication } from './job-application.schema';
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
  async getApplication(
    tracker: ApplicationTracker,
    id: number,
  ): Promise<JobApplication> {
    const application = await this.dataSource
      .getRepository(JobApplication)
      .findOne({
        where: { id, trackerId: tracker.id },
        relations: { statusHistory: true },
        order: { statusHistory: { id: 'ASC' } },
      });
    if (!application) {
      throw new NotFoundException({ error: 'not_found' });
    }
    return application;
  }
}
