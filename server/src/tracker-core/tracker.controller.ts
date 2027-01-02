import { CurrentUser } from '@nestjs/authentication';
import {
  BadRequestException,
  Body,
  Controller,
  ForbiddenException,
  Get,
  Post,
} from '@nestjs/common';
import { z } from 'zod';
import { Account } from '../account/account.entity';
import { User } from '../account/user.entity';
import type { TrackerInfo } from './tracker-info';
import { newTrackerSchema } from './tracker.schema';
import { TrackerService } from './tracker.service';
import { TrackerTypes } from './tracker-types';

/** The endpoints without a `:trackerId`, for every User. */
@Controller('trackers')
export class TrackerController {
  constructor(
    private readonly trackerService: TrackerService,
    private readonly trackerTypes: TrackerTypes,
  ) {}

  @Get()
  async getTrackers(
    @CurrentUser() account: Account,
  ): Promise<{ trackers: TrackerInfo[] }> {
    const user = requireUser(account);
    const trackers = await this.trackerService.getTrackers(user);
    return {
      trackers: trackers.map((tracker) =>
        this.trackerService.toTrackerInfo(tracker, user),
      ),
    };
  }

  @Post()
  async createTracker(
    @CurrentUser() account: Account,
    @Body() body: unknown,
  ): Promise<TrackerInfo> {
    // Before the input: no permission is reported first.
    const user = requireUser(account);
    const input = newTrackerSchema(this.trackerTypes).safeParse(body);
    if (!input.success) {
      throw new BadRequestException({
        errors: z.flattenError(input.error).fieldErrors,
      });
    }

    const { type, name } = input.data;
    const tracker = await this.trackerService.createTracker(user, type, name);
    return this.trackerService.toTrackerInfo(tracker, user);
  }
}

/** An Administrator has no trackers (FR 3.5). */
function requireUser(account: Account): User {
  if (!(account instanceof User)) {
    throw new ForbiddenException({ error: 'no_permission' });
  }
  return account;
}
