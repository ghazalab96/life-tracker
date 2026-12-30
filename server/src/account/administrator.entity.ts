import { ChildEntity, Column } from 'typeorm';
import { Account } from './account.entity';
import { AccountRole, AdminPermission } from './account.enums';

@ChildEntity(AccountRole.ADMINISTRATOR)
export class Administrator extends Account {
  @Column({ type: 'text', array: true, nullable: true })
  permissions: AdminPermission[] | null;
}
