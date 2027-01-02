import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';
import type { TrackerType } from '../account/account.enums';
import type { User } from '../account/user.entity';
import { Role } from './tracker-core.enums';
import type { TrackerInfo } from './tracker-info';
import { TrackerTypes } from './tracker-types';
import { Tracker } from './tracker.entity';

@Injectable()
export class TrackerService {
  constructor(
    private readonly dataSource: DataSource,
    private readonly trackerTypes: TrackerTypes,
  ) {}

  /**
   * Creates a tracker with this User as its Owner. Expects a name that was
   * already checked and a type that a module registered.
   */
  async createTracker(
    owner: User,
    type: TrackerType,
    name: string,
  ): Promise<Tracker> {
    const tracker = this.trackerTypes.create(type);
    tracker.name = name;
    tracker.addMember(owner, Role.OWNER);
    // Saves the membership too. In one transaction, so a tracker never exists
    // without an Owner.
    return this.dataSource.transaction((manager) => manager.save(tracker));
  }

  /**
   * All trackers of which this User is a member, oldest first. Each has only
   * the membership of this User loaded, which is enough for `getRole(user)`.
   */
  getTrackers(user: User): Promise<Tracker[]> {
    return this.dataSource.getRepository(Tracker).find({
      where: { memberships: { userId: user.id } },
      relations: { memberships: true },
      order: { createdAt: 'ASC', id: 'ASC' },
    });
  }

  /**
   * The tracker with this id, or `null` if it does not exist or this User is
   * no member. Has only the membership of this User loaded.
   */
  getTracker(user: User, id: number): Promise<Tracker | null> {
    return this.dataSource.getRepository(Tracker).findOne({
      where: { id, memberships: { userId: user.id } },
      relations: { memberships: true },
    });
  }

  /** The kind of this tracker: the value of its column `type`. */
  getType(tracker: Tracker): TrackerType {
    const { discriminatorValue } = this.dataSource.getMetadata(
      tracker.constructor,
    );
    return discriminatorValue as TrackerType;
  }

  /** Expects a tracker of which this User is a member. */
  toTrackerInfo(tracker: Tracker, user: User): TrackerInfo {
    const role = tracker.getRole(user);
    if (!role) {
      throw new Error(`The User is no member of the tracker ${tracker.id}`);
    }
    // Named one by one, so nothing else gets into the answer.
    return {
      id: tracker.id,
      name: tracker.name,
      type: this.getType(tracker),
      role,
    };
  }
}
