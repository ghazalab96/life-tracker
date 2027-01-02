import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';
import type { TrackerType } from '../account/account.enums';
import { TRACKER_TYPE_KEY, TrackerAccessGuard } from './tracker-access.guard';

/**
 * Lets only members use the endpoints of this controller, and only an Owner or
 * Editor those that are not a `GET`. Set it on a controller class whose path
 * contains `:trackerId`. With a type, trackers of another kind are not found.
 *
 * The module of the controller must import `TrackerCoreModule`.
 */
export function TrackerAccess(type?: TrackerType): ClassDecorator {
  return applyDecorators(
    SetMetadata(TRACKER_TYPE_KEY, type),
    UseGuards(TrackerAccessGuard),
  );
}
