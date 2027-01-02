import {
  Check,
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { User } from '../account/user.entity';
import { Role } from './tracker-core.enums';
import { Tracker } from './tracker.entity';

/** A User is a member of a tracker, with exactly one role. */
@Entity('membership')
@Check('CHK_membership_role', `"role" IN ('OWNER', 'EDITOR', 'VIEWER')`)
export class Membership {
  @PrimaryColumn({ name: 'tracker_id', type: 'integer' })
  trackerId: number;

  @Index('IDX_membership_user_id')
  @PrimaryColumn({ name: 'user_id', type: 'integer' })
  userId: number;

  @ManyToOne(() => Tracker, (tracker) => tracker.memberships, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'tracker_id' })
  tracker: Relation<Tracker>;

  @ManyToOne(() => User, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user: Relation<User>;

  @Column({ type: 'varchar' })
  role: Role;

  /** Whether this member may change the entries of the tracker. */
  canEdit(): boolean {
    return this.role === Role.OWNER || this.role === Role.EDITOR;
  }
}
