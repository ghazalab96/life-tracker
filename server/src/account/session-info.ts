import type { Account } from './account.entity';
import { AccountRole } from './account.enums';
import { Administrator } from './administrator.entity';

/** What the client may know about the person who is logged in. */
export interface SessionInfo {
  username: string;
  role: AccountRole;
}

/** Names the fields one by one, so the password hash never gets out. */
export function toSessionInfo(account: Account): SessionInfo {
  return {
    username: account.username,
    role:
      account instanceof Administrator
        ? AccountRole.ADMINISTRATOR
        : AccountRole.USER,
  };
}
