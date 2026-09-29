import { Column, CreateDateColumn, DeleteDateColumn, Entity, Index, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';

/**
 * Where a sign-up is in the launch pipeline.
 *
 * Stored as a plain varchar with a check constraint rather than a Postgres enum: the set is
 * expected to grow as the launch process firms up, and adding a value to an enum type is a
 * migration that locks the table, while widening a check constraint is not.
 */
export const WAITLIST_STATUSES = ['pending', 'invited', 'converted', 'declined'] as const;
export type WaitlistStatus = (typeof WAITLIST_STATUSES)[number];

export function isWaitlistStatus(value: string): value is WaitlistStatus {
  return (WAITLIST_STATUSES as readonly string[]).includes(value);
}

@Entity('waitlist')
export class WaitlistEntryEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'first_name', type: 'varchar', length: 120 })
  firstName!: string;

  @Column({ name: 'last_name', type: 'varchar', length: 120 })
  lastName!: string;

  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Index('IDX_waitlist_status')
  @Column({ type: 'varchar', length: 20, default: 'pending' })
  status!: WaitlistStatus;

  /** Internal only. Never returned to the person who signed up. */
  @Column({ type: 'varchar', length: 1000, nullable: true })
  notes!: string | null;

  /** Set when an admin moves the entry to `invited`, so "how long have they waited" is answerable. */
  @Column({ name: 'invited_at', type: 'timestamptz', nullable: true })
  invitedAt!: Date | null;

  @Column({ name: 'status_updated_by_email', type: 'varchar', length: 255, nullable: true })
  statusUpdatedByEmail!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
