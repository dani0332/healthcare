import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AdminUserRoleEntity } from './admin-user-role.entity';

/**
 * Admin identities live here, not in `users`. The two tables never join.
 *
 * The separation is the point: an end-user session can never be escalated into an admin
 * session because there is no flag on `users` to flip, and a defect in end-user auth
 * cannot mint an admin token (different audience, different signing claims, different
 * cookies). The cost is a second auth surface, which is why `AdminAuthModule` reuses the
 * existing `PasswordService`, `MfaService`, and `AuthTokenStoreService` rather than
 * re-implementing them.
 */
@Entity('admin_users')
export class AdminUserEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email!: string;

  @Column({ name: 'password_hash', type: 'varchar', length: 255 })
  passwordHash!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 150 })
  fullName!: string;

  /**
   * Disabling is the reversible alternative to deletion: the row and its audit trail stay
   * intact, but `AdminJwtStrategy` rejects every request, so live sessions die on their
   * next call rather than at token expiry.
   */
  @Column({ name: 'is_active', type: 'boolean', default: true })
  isActive!: boolean;

  @Column({ name: 'mfa_enabled', type: 'boolean', default: false })
  mfaEnabled!: boolean;

  @Column({ name: 'mfa_secret', type: 'text', nullable: true, select: false })
  mfaSecret!: string | null;

  @Column({ name: 'mfa_backup_codes_hash', type: 'jsonb', nullable: true, select: false })
  mfaBackupCodesHash!: string[] | null;

  /**
   * Forces a password change on next sign-in. Set when an admin is created by another
   * admin, or after a password reset, so a Super-Admin-chosen password is never the
   * long-term credential.
   */
  @Column({ name: 'must_change_password', type: 'boolean', default: false })
  mustChangePassword!: boolean;

  /**
   * Bumped on password change, MFA change, role change, and deactivation. Access tokens
   * carry this as `ver`; any token minted before the current value is rejected. This is
   * what makes a role revocation take effect immediately instead of at token expiry.
   */
  @Column({ name: 'credentials_updated_at', type: 'timestamptz', default: () => 'now()' })
  credentialsUpdatedAt!: Date;

  @Column({ name: 'last_login_at', type: 'timestamptz', nullable: true })
  lastLoginAt!: Date | null;

  @Column({ name: 'last_login_ip', type: 'varchar', length: 45, nullable: true })
  lastLoginIp!: string | null;

  @Column({ name: 'failed_login_attempts', type: 'int', default: 0 })
  failedLoginAttempts!: number;

  @Column({ name: 'locked_until', type: 'timestamptz', nullable: true })
  lockedUntil!: Date | null;

  @Column({ name: 'created_by_admin_id', type: 'uuid', nullable: true })
  createdByAdminId!: string | null;

  @ManyToOne(() => AdminUserEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'created_by_admin_id' })
  createdByAdmin!: AdminUserEntity | null;

  @OneToMany(() => AdminUserRoleEntity, (assignment) => assignment.adminUser)
  roleAssignments!: AdminUserRoleEntity[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
