import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { AdminRoleEntity } from './admin-role.entity';

/**
 * One granted permission key on one role.
 *
 * `permissionKey` is deliberately a plain varchar with no FK — the catalog lives in code,
 * not in a table. Keys that disappear from the vocabulary are filtered out at read time by
 * `filterKnownPermissions`, so removing a permission from the code never breaks sign-in for
 * admins whose roles still reference it.
 */
@Entity('admin_role_permissions')
@Unique('uq_admin_role_permissions_role_key', ['roleId', 'permissionKey'])
export class AdminRolePermissionEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'role_id', type: 'uuid' })
  roleId!: string;

  @ManyToOne(() => AdminRoleEntity, (role) => role.permissions, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'role_id' })
  role!: AdminRoleEntity;

  @Column({ name: 'permission_key', type: 'varchar', length: 100 })
  permissionKey!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
