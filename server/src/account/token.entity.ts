import {
  Column,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  type Relation,
} from 'typeorm';
import { Account } from './account.entity';
import { TokenType } from './account.enums';

/** A verification or reset link that was sent to an account. */
@Entity('token')
export class Token {
  @PrimaryGeneratedColumn('identity', {
    type: 'integer',
    generatedIdentity: 'ALWAYS',
  })
  id: number;

  @Index('IDX_token_account_id')
  @Column({ name: 'account_id', type: 'integer' })
  accountId: number;

  @ManyToOne(() => Account, (account) => account.tokens, {
    nullable: false,
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'account_id' })
  account: Relation<Account>;

  /** SHA-256 (hex) of the token. The token itself is only in the email. */
  @Index('UQ_token_value', { unique: true })
  @Column({ type: 'varchar', length: 64 })
  value: string;

  @Column({ type: 'varchar' })
  type: TokenType;

  @Column({ name: 'expires_at', type: 'timestamptz' })
  expiresAt: Date;

  @Column({ type: 'boolean', default: false })
  used: boolean;

  isValid(): boolean {
    return !this.used && this.expiresAt.getTime() > Date.now();
  }
}
