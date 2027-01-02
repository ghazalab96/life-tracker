import { CurrentUser } from '@nestjs/authentication';
import { Controller, Get } from '@nestjs/common';
import { User } from '../account/user.entity';
import { CurrentTracker } from './current-tracker.decorator';
import { TrackerAccess } from './tracker-access.decorator';
import type { TrackerInfo } from './tracker-info';
import { Tracker } from './tracker.entity';
import { TrackerService } from './tracker.service';

/** The endpoints for one tracker of any kind, for its members. */
@TrackerAccess()
@Controller('trackers/:trackerId')
export class TrackerDetailsController {
  constructor(private readonly trackerService: TrackerService) {}

  @Get()
  getTracker(
    @CurrentTracker() tracker: Tracker,
    // Only a User passes the access check.
    @CurrentUser() user: User,
  ): TrackerInfo {
    return this.trackerService.toTrackerInfo(tracker, user);
  }
}
