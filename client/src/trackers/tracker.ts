/** What a member may do in a tracker. Not the `Role` of the login. */
export type TrackerRole = 'OWNER' | 'EDITOR' | 'VIEWER'

/** A tracker, as the server sends it. */
export type Tracker = {
  id: number
  name: string
  type: 'APPLICATION'
  /** The role of the logged-in person in this tracker. */
  role: TrackerRole
}

/**
 * Whether to show the buttons to add, change and delete. This only hides
 * buttons: the server checks the role again on every request.
 */
export function canEdit(role: TrackerRole): boolean {
  return role === 'OWNER' || role === 'EDITOR'
}
