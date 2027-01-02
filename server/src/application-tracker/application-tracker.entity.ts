import { ChildEntity } from 'typeorm';
import { TrackerType } from '../account/account.enums';
import { Tracker } from '../tracker-core/tracker.entity';

/** A tracker for job applications. */
@ChildEntity(TrackerType.APPLICATION)
export class ApplicationTracker extends Tracker {}
