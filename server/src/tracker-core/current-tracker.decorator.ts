import { createParamDecorator, type ExecutionContext } from '@nestjs/common';
import type { TrackerRequest } from './tracker-access.guard';

/**
 * The tracker that `@TrackerAccess` checked. Throws without this check, so a
 * controller cannot forget it. Only the membership of the person who asks is
 * loaded: do not save this object, or TypeORM deletes all other memberships.
 */
export const CurrentTracker = createParamDecorator(
  (_: unknown, context: ExecutionContext) => {
    const { tracker } = context.switchToHttp().getRequest<TrackerRequest>();
    if (!tracker) {
      throw new Error('@CurrentTracker() needs @TrackerAccess() on the class');
    }
    return tracker;
  },
);
