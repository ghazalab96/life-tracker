import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import type { Account } from '../account/account.entity';
import type { TrackerType } from '../account/account.enums';
import { User } from '../account/user.entity';
import { parseId } from './parse-id';
import type { Tracker } from './tracker.entity';
import { TrackerService } from './tracker.service';

/** Metadata key of the only kind of tracker that a controller accepts. */
export const TRACKER_TYPE_KEY = 'tracker-core:tracker-type';

export interface TrackerRequest extends Request {
  /** Set by the global guard of `@nestjs/authentication`. */
  user?: Account;
  /** Set by `TrackerAccessGuard`. */
  tracker?: Tracker;
}

/**
 * The one check of membership and role. Use it with `@TrackerAccess`. It asks
 * the database on every request, so a removed member loses access at once.
 */
@Injectable()
export class TrackerAccessGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly trackerService: TrackerService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<TrackerRequest>();
    const type = this.reflector.get<TrackerType | undefined>(
      TRACKER_TYPE_KEY,
      context.getClass(),
    );

    const tracker = await this.findTracker(request);
    if (!tracker || (type && this.trackerService.getType(tracker) !== type)) {
      // The same answer for every reason, so nobody learns which trackers exist.
      throw new NotFoundException({ error: 'not_found' });
    }

    // Everything except GET is a change, so a new endpoint is closed for a
    // Viewer without any extra work.
    const [membership] = tracker.memberships;
    if (request.method !== 'GET' && !membership.canEdit()) {
      throw new ForbiddenException({ error: 'no_permission' });
    }

    request.tracker = tracker;
    return true;
  }

  private async findTracker(request: TrackerRequest): Promise<Tracker | null> {
    const id = parseId(request.params.trackerId);
    // An Administrator is never a member.
    if (id === undefined || !(request.user instanceof User)) {
      return null;
    }
    return this.trackerService.getTracker(request.user, id);
  }
}
