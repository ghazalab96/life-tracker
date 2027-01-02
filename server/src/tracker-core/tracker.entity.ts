import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  type Relation,
  TableInheritance,
} from 'typeorm';
import type { User } from '../account/user.entity';
import { Membership } from './membership.entity';
import { Role } from './tracker-core.enums';

/** One table holds every kind of tracker; `type` tells them apart. */
@Entity('tracker')
@TableInheritance({ column: { name: 'type', type: 'varchar' } })
export abstract class Tracker {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
  })
  id: number;

  @Column({ type: 'varchar', length: 60 })
  name: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  /** Only there if it was loaded. New members are saved with the tracker. */
  @OneToMany(() => Membership, (membership) => membership.tracker, {
    cascade: ['insert'],
  })
  memberships: Relation<Membership[]>;

  /** Adds the member to this object; the caller saves it. */
  addMember(user: User, role: Role): void {
    const membership = new Membership();
    membership.userId = user.id;
    membership.role = role;
    // TypeORM does not allow a default value for a relation.
    this.memberships ??= [];
    this.memberships.push(membership);
  }

  /**
   * The role of this User, or `undefined` for a person who is no member.
   * Looks only at the loaded memberships.
   */
  getRole(user: User): Role | undefined {
    return this.memberships?.find((membership) => membership.userId === user.id)
      ?.role;
  }
}
