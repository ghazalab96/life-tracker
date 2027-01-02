import { Injectable } from '@nestjs/common';
import type { TrackerType } from '../account/account.enums';
import type { Tracker } from './tracker.entity';

/**
 * The kinds of tracker that exist. Each tracker module registers its own class
 * when the app starts, so `tracker-core` does not need to know them.
 */
@Injectable()
export class TrackerTypes {
  private readonly factories = new Map<TrackerType, () => Tracker>();

  register(type: TrackerType, create: () => Tracker): void {
    this.factories.set(type, create);
  }

  /** Whether a module registered this kind. */
  has(type: TrackerType): boolean {
    return this.factories.has(type);
  }

  /** Makes a new, empty tracker of this kind. Throws if nobody registered it. */
  create(type: TrackerType): Tracker {
    const create = this.factories.get(type);
    if (!create) {
      throw new Error(`No module registered the tracker type ${type}`);
    }
    return create();
  }
}
