import { ChildEntity, Column } from 'typeorm';
import { Account } from './account.entity';
import { AccountRole, TrackerType } from './account.enums';

// TypeORM treats every column of a child entity as nullable. The migration
// makes the columns with a default NOT NULL by hand.
@ChildEntity(AccountRole.USER)
export class User extends Account {
  @Column({ name: 'email_verified', type: 'boolean', default: false })
  emailVerified: boolean;

  @Column({ name: 'dark_mode', type: 'boolean', default: false })
  darkMode: boolean;

  @Column({ name: 'enabled_modules', type: 'text', array: true, default: [] })
  enabledModules: TrackerType[];

  @Column({
    name: 'pending_email',
    type: 'varchar',
    length: 254,
    nullable: true,
  })
  pendingEmail: string | null;
}
