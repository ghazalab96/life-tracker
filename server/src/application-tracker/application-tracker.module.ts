import { Module, type OnModuleInit } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TrackerType } from '../account/account.enums';
import { TrackerCoreModule } from '../tracker-core/tracker-core.module';
import { TrackerTypes } from '../tracker-core/tracker-types';
import { ApplicationTracker } from './application-tracker.entity';
import { JobApplicationController } from './job-application.controller';
import { JobApplication } from './job-application.entity';
import { JobApplicationService } from './job-application.service';
import { StatusChange } from './status-change.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ApplicationTracker,
      JobApplication,
      StatusChange,
    ]),
    TrackerCoreModule,
  ],
  controllers: [JobApplicationController],
  providers: [JobApplicationService],
})
export class ApplicationTrackerModule implements OnModuleInit {
  constructor(private readonly trackerTypes: TrackerTypes) {}

  onModuleInit(): void {
    this.trackerTypes.register(
      TrackerType.APPLICATION,
      () => new ApplicationTracker(),
    );
  }
}
