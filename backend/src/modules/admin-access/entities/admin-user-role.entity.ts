import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { AdminRoleEntity } from './admin-role.entity';
import { AdminUserEntity } from './admin-user.entity';

/**
 * Role assignment. An explicit join entity rather than a `@JoinTable` so that who granted
 * what, and when, survives in the row itself — the audit log records the action, this
 * records the resulting state.
 */
@Entity('admin_user_roles')
@Unique('uq_admin_user_roles_admin_role', ['adminUserId', 'roleId'])
export class AdminUserRoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'admin_user_id', type: 'uuid' })
  adminUserId!: string;

  @ManyToOne(() => AdminUserEntity, (adminUser) => adminUser.roleAssignments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'admin_user_id' })
  adminUser!: AdminUserEntity;

  @Column({ name: 'role_id', type: 'uuid' })
  roleId!: string;

  @ManyToOne(() => AdminRoleEntity, (role) => role.assignments, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'role_id' })
  role!: AdminRoleEntity;

  @Column({ name: 'assigned_by_admin_id', type: 'uuid', nullable: true })
  assignedByAdminId!: string | null;

  @CreateDateColumn({ name: 'assigned_at', type: 'timestamptz' })
  assignedAt!: Date;
}
