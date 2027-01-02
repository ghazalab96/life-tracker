import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  type Relation,
} from 'typeorm';
import { Account } from './account.entity';

/** A login of an account in one browser. */
@Entity('session')
export class Session {
  /** SHA-256 (hex) of the secret. The secret itself is only in the cookie. */
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id: string;

  @Index('IDX_session_account_id')
  @Column({ name: 'account_id', type: 'integer' })
  accountId: number;

  @ManyToOne(() => Account, { nullable: false, onDelete: 'CASCADE' })
  @JoinColumn({ name: 'account_id' })
  account: Relation<Account>;

  @Column({ name: 'created_at', type: 'timestamptz' })
  createdAt: Date;

  /** Time of the last request; the 30 minutes (NFR-06) start here. */
  @Column({ name: 'last_active_at', type: 'timestamptz' })
  lastActiveAt: Date;

  /** The login ends here at the latest, even with activity. */
  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;
}
