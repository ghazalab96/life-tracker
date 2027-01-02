import {
  Column,
  CreateDateColumn,
  Entity,
  type FindOperator,
  Index,
  OneToMany,
  PrimaryGeneratedColumn,
  Raw,
  type Relation,
  TableInheritance,
} from 'typeorm';
import { hashPassword, verifyPassword } from './password-hasher';
import { Token } from './token.entity';

/** Unique indexes of `account`; PostgreSQL names them in a unique violation. */
export const USERNAME_UNIQUE_INDEX = 'UQ_account_username_lower';
export const EMAIL_UNIQUE_INDEX = 'UQ_account_email';

/** Finds a username regardless of case, with the expression of the index. */
export function usernameEquals(username: string): FindOperator<string> {
  return Raw((column) => `lower(${column}) = lower(:username)`, { username });
}

/** One table holds every kind of account; `role` tells them apart. */
@Entity('account')
@TableInheritance({ column: { name: 'role', type: 'varchar' } })
// On lower(username). TypeORM cannot describe such an index, so the migration
// creates it and `synchronize: false` stops migration:generate from dropping it.
@Index(USERNAME_UNIQUE_INDEX, { synchronize: false })
export abstract class Account {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
  })
  id: number;

  @Column({ type: 'varchar', length: 30 })
  username: string;

  /** Always lowercase. */
  @Index(EMAIL_UNIQUE_INDEX, { unique: true })
  @Column({ type: 'varchar', length: 254 })
  email: string;

  @Column({ name: 'password_hash', type: 'varchar' })
  passwordHash: string;

  @Column({ type: 'boolean', default: false })
  banned: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  @OneToMany(() => Token, (token) => token.account)
  tokens: Relation<Token[]>;

  checkPassword(password: string): Promise<boolean> {
    return verifyPassword(password, this.passwordHash);
  }

  /**
   * Sets the new hash on this object; the caller saves it. The caller also
   * checks the password rule (FR 1.3) first.
   */
  async changePassword(newPassword: string): Promise<void> {
    this.passwordHash = await hashPassword(newPassword);
  }
}
