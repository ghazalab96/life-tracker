import { Membership } from './membership.entity';
import { Role } from './tracker-core.enums';

describe('Membership.canEdit', () => {
  it.each([
    [Role.OWNER, true],
    [Role.EDITOR, true],
    [Role.VIEWER, false],
  ])('for the role %s is %s', (role, expected) => {
    const membership = new Membership();
    membership.role = role;

    expect(membership.canEdit()).toBe(expected);
  });
});
