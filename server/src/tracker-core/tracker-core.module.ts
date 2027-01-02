import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Membership } from './membership.entity';
import { TrackerDetailsController } from './tracker-details.controller';
import { TrackerTypes } from './tracker-types';
import { TrackerController } from './tracker.controller';
import { Tracker } from './tracker.entity';
import { TrackerService } from './tracker.service';

/** What all trackers share. It must not import a tracker module. */
@Module({
  imports: [TypeOrmModule.forFeature([Tracker, Membership])],
  controllers: [TrackerController, TrackerDetailsController],
  providers: [TrackerTypes, TrackerService],
  // TrackerService is for TrackerAccessGuard, which runs in the module of the
  // controller that uses it.
  exports: [TrackerTypes, TrackerService],
})
export class TrackerCoreModule {}
