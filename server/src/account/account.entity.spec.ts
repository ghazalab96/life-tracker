import { Administrator } from './administrator.entity';
import { User } from './user.entity';

describe.each([
  ['User', User],
  ['Administrator', Administrator],
])('password of a %s', (_name, AccountClass) => {
  it('changePassword stores a hash that checkPassword accepts', async () => {
    const account = new AccountClass();

    await account.changePassword('secret123');

    expect(account.passwordHash).toMatch(/^scrypt\$/);
    expect(account.passwordHash).not.toContain('secret123');
    await expect(account.checkPassword('secret123')).resolves.toBe(true);
    await expect(account.checkPassword('secret124')).resolves.toBe(false);
  });

  it('changePassword makes the old password invalid', async () => {
    const account = new AccountClass();
    await account.changePassword('secret123');

    await account.changePassword('another456');

    await expect(account.checkPassword('secret123')).resolves.toBe(false);
    await expect(account.checkPassword('another456')).resolves.toBe(true);
  });
});
