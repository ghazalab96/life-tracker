import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Membership } from './membership.entity';
import { TrackerTypes } from './tracker-types';
import { Tracker } from './tracker.entity';
import { TrackerService } from './tracker.service';

/** What all trackers share. It must not import a tracker module. */
@Module({
  imports: [TypeOrmModule.forFeature([Tracker, Membership])],
  providers: [TrackerTypes, TrackerService],
  exports: [TrackerTypes],
})
export class TrackerCoreModule {}
