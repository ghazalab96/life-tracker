import type { ApplicationStatus, JobType } from './application-tracker.enums';
import type { Interview, JobApplication } from './job-application.entity';

/** One line of the list: `ApplicationSummary` of the REST contract. */
export interface ApplicationSummary {
  id: number;
  company: string;
  position: string;
  jobType: JobType;
  status: ApplicationStatus;
  /** In percent. */
  progress: number;
}

/** All data of an application: `Application` of the REST contract. */
export interface ApplicationInfo extends ApplicationSummary {
  applicationDate: string | null;
  interviewDates: Interview[];
  deadline: string | null;
  link: string | null;
  location: string | null;
  contactPerson: string | null;
  salary: string | null;
  documents: string | null;
  /** Newest first. `changedAt` is an ISO time. */
  statusHistory: { status: ApplicationStatus; changedAt: string }[];
}

// Both need the loaded history. The fields are named one by one, so nothing
// else gets into the answer.

export function toApplicationSummary(
  application: JobApplication,
): ApplicationSummary {
  return {
    id: application.id,
    company: application.company,
    position: application.position,
    jobType: application.jobType,
    status: application.status,
    progress: application.getProgress(),
  };
}

export function toApplicationInfo(
  application: JobApplication,
): ApplicationInfo {
  return {
    ...toApplicationSummary(application),
    applicationDate: application.applicationDate,
    interviewDates: application.interviewDates,
    deadline: application.deadline,
    link: application.link,
    location: application.location,
    contactPerson: application.contactPerson,
    salary: application.salary,
    documents: application.documents,
    statusHistory: application.statusHistory
      .map(({ status, changedAt }) => ({
        status,
        changedAt: changedAt.toISOString(),
      }))
      .reverse(),
  };
}
