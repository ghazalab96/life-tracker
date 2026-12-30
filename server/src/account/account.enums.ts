/** Values of the discriminator column `account.role`. */
export enum AccountRole {
  USER = 'USER',
  ADMINISTRATOR = 'ADMINISTRATOR',
}

export enum AdminPermission {
  MANAGE_ADMINS = 'MANAGE_ADMINS',
  BAN_ACCOUNTS = 'BAN_ACCOUNTS',
  TRIGGER_RESET = 'TRIGGER_RESET',
  VIEW_ACCOUNTS = 'VIEW_ACCOUNTS',
}

export enum TokenType {
  VERIFICATION = 'VERIFICATION',
  RESET = 'RESET',
}

/** The tracker modules a User can switch on. */
export enum TrackerType {
  APPLICATION = 'APPLICATION',
  CHORES = 'CHORES',
}
