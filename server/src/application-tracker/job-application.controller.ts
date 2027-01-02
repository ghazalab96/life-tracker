import {
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Post,
  Put,
} from '@nestjs/common';
import { TrackerType } from '../account/account.enums';
import { CurrentTracker } from '../tracker-core/current-tracker.decorator';
import { parseId } from '../tracker-core/parse-id';
import { TrackerAccess } from '../tracker-core/tracker-access.decorator';
import {
  type ApplicationInfo,
  type ApplicationSummary,
  toApplicationInfo,
  toApplicationSummary,
} from './application-info';
import { ApplicationTracker } from './application-tracker.entity';
import { newApplicationSchema } from './job-application.schema';
import { JobApplicationService } from './job-application.service';
import { parseInput } from './parse-input';

/** The job applications of one tracker, for its members. */
@TrackerAccess(TrackerType.APPLICATION)
@Controller('trackers/:trackerId/applications')
export class JobApplicationController {
  constructor(private readonly jobApplicationService: JobApplicationService) {}

  @Get()
  async getApplications(
    @CurrentTracker() tracker: ApplicationTracker,
  ): Promise<{ applications: ApplicationSummary[] }> {
    const applications =
      await this.jobApplicationService.getApplications(tracker);
    return { applications: applications.map(toApplicationSummary) };
  }

  @Post()
  async addApplication(
    @CurrentTracker() tracker: ApplicationTracker,
    @Body() body: unknown,
  ): Promise<ApplicationInfo> {
    const input = parseInput(newApplicationSchema, body);
    return toApplicationInfo(
      await this.jobApplicationService.addApplication(tracker, input),
    );
  }

  @Get(':applicationId')
  async getApplication(
    @CurrentTracker() tracker: ApplicationTracker,
    @Param('applicationId') applicationId: string,
  ): Promise<ApplicationInfo> {
    return toApplicationInfo(
      await this.jobApplicationService.getApplication(
        tracker,
        requireId(applicationId),
      ),
    );
  }

  @Put(':applicationId')
  async editApplication(
    @CurrentTracker() tracker: ApplicationTracker,
    @Param('applicationId') applicationId: string,
    @Body() body: unknown,
  ): Promise<ApplicationInfo> {
    return toApplicationInfo(
      await this.jobApplicationService.editApplication(
        tracker,
        requireId(applicationId),
        body,
      ),
    );
  }

  @Put(':applicationId/status')
  async changeStatus(
    @CurrentTracker() tracker: ApplicationTracker,
    @Param('applicationId') applicationId: string,
    @Body() body: unknown,
  ): Promise<ApplicationInfo> {
    return toApplicationInfo(
      await this.jobApplicationService.changeStatus(
        tracker,
        requireId(applicationId),
        body,
      ),
    );
  }

  @Delete(':applicationId')
  async deleteApplication(
    @CurrentTracker() tracker: ApplicationTracker,
    @Param('applicationId') applicationId: string,
  ): Promise<Record<string, never>> {
    await this.jobApplicationService.deleteApplication(
      tracker,
      requireId(applicationId),
    );
    return {};
  }
}

/** A text that cannot be an id is answered like an unknown id. */
function requireId(text: string): number {
  const id = parseId(text);
  if (id === undefined) {
    throw new NotFoundException({ error: 'not_found' });
  }
  return id;
}
