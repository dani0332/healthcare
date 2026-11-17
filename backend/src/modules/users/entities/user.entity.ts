import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  OneToMany,
  OneToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { UserGuideProgressEntity } from './user-guide-progress.entity';
import { UserPreferencesEntity } from './user-preferences.entity';
import { TermsAcceptanceEntity } from './terms-acceptance.entity';
import { UserPlan } from './user.enums';
import { UserSecurityTokenEntity } from './user-security-token.entity';
import { SubscriptionEntity } from '../../subscriptions/entities/subscription.entity';

@Entity('users')
export class UserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 100, nullable: true })
  fullName!: string | null;

  @Column({ name: 'email_verified', type: 'boolean', default: false })
  emailVerified!: boolean;

  @Column({ name: 'email_verified_at', type: 'timestamptz', nullable: true })
  emailVerifiedAt!: Date | null;

  @Column({ name: 'mfa_enabled', type: 'boolean', default: false })
  mfaEnabled!: boolean;

  @Column({ name: 'mfa_secret', type: 'text', nullable: true, select: false })
  mfaSecret!: string | null;

  @Column({ name: 'mfa_backup_codes_hash', type: 'jsonb', nullable: true, select: false })
  mfaBackupCodesHash!: string[] | null;

  @Column({ type: 'enum', enum: UserPlan, default: UserPlan.ESSENTIAL })
  plan!: UserPlan;

  @Column({ name: 'stripe_customer_id', type: 'varchar', length: 255, nullable: true })
  stripeCustomerId!: string | null;

  @Column({ name: 'stripe_subscription_id', type: 'varchar', length: 255, nullable: true })
  stripeSubscriptionId!: string | null;

  @Column({ name: 'is_admin', type: 'boolean', default: false })
  isAdmin!: boolean;

  /**
   * IANA timezone name (`Asia/Karachi`), set by the user. Null falls back to UTC.
   * The database stays UTC throughout — this is used only to compute which UTC instant
   * a wall-clock slot refers to, and to place day boundaries on read.
   */
  @Column({ type: 'varchar', length: 64, nullable: true })
  timezone!: string | null;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;

  /**
   * The sign-in before the current one, which is what Settings means by "last login".
   *
   * `lastLoginAt` is written as the sign-in completes, so reading it back from inside a
   * session only ever says "now".
   */
  @Column({ name: 'previous_login_at', type: 'timestamptz', nullable: true })
  previousLoginAt!: Date | null;

  @Column({ name: 'login_ip', type: 'varchar', length: 45, nullable: true })
  loginIp!: string | null;

  /**
   * Credential for the external calendar subscription. Null until the user first opens the
   * subscribe panel; replacing it revokes every calendar already subscribed.
   */
  @Column({ name: 'calendar_feed_token', type: 'varchar', length: 128, nullable: true, select: false })
  calendarFeedToken!: string | null;

  @Column({ name: 'calendar_feed_token_created_at', type: 'timestamptz', nullable: true, select: false })
  calendarFeedTokenCreatedAt!: Date | null;

  @Column({ name: 'credentials_updated_at', type: 'timestamptz', default: () => 'now()' })
  credentialsUpdatedAt!: Date;

  @Column({ name: 'deletion_requested_at', type: 'timestamptz', nullable: true })
  deletionRequestedAt!: Date | null;

  @Column({ name: 'deletion_due_at', type: 'timestamptz', nullable: true })
  deletionDueAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;

  @OneToOne(() => UserPreferencesEntity, (preferences) => preferences.user)
  preferences?: UserPreferencesEntity;

  @OneToOne(() => UserGuideProgressEntity, (progress) => progress.user)
  guideProgress?: UserGuideProgressEntity;

  @OneToMany(() => TermsAcceptanceEntity, (acceptance) => acceptance.user)
  termsAcceptances?: TermsAcceptanceEntity[];

  @OneToMany(() => UserSecurityTokenEntity, (token) => token.user)
  securityTokens?: UserSecurityTokenEntity[];

  @OneToOne(() => SubscriptionEntity, (subscription) => subscription.user)
  subscription?: SubscriptionEntity;
}
