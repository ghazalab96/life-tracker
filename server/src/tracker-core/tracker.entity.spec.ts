import { User } from '../account/user.entity';
import { Role } from './tracker-core.enums';
import { Tracker } from './tracker.entity';

class TestTracker extends Tracker {}

function userWithId(id: number): User {
  const user = new User();
  user.id = id;
  return user;
}

describe('Members of a Tracker', () => {
  it.each(Object.values(Role))('addMember gives the role %s', (role) => {
    const tracker = new TestTracker();
    const anna = userWithId(1);

    tracker.addMember(anna, role);

    expect(tracker.getRole(anna)).toBe(role);
  });

  it('getRole keeps the roles of several members apart', () => {
    const tracker = new TestTracker();
    tracker.addMember(userWithId(1), Role.OWNER);
    tracker.addMember(userWithId(2), Role.VIEWER);

    // Other objects with the same ids, as in the next request.
    expect(tracker.getRole(userWithId(1))).toBe(Role.OWNER);
    expect(tracker.getRole(userWithId(2))).toBe(Role.VIEWER);
  });

  it('getRole returns undefined for a person who is no member', () => {
    const tracker = new TestTracker();
    expect(tracker.getRole(userWithId(2))).toBeUndefined();

    tracker.addMember(userWithId(1), Role.OWNER);

    expect(tracker.getRole(userWithId(2))).toBeUndefined();
  });
});
