import type { TrackerType } from '../account/account.enums';
import type { Role } from './tracker-core.enums';

/** What a member gets to know about a tracker: `Tracker` of the REST contract. */
export interface TrackerInfo {
  id: number;
  name: string;
  type: TrackerType;
  /** The role of the person who asks. */
  role: Role;
}
