import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { AdminRolePermissionEntity } from './admin-role-permission.entity';
import { AdminUserRoleEntity } from './admin-user-role.entity';

/**
 * Roles are rows so a Super Admin can create and reshape them without a deploy. What a
 * role may grant is still bounded by the code-owned permission vocabulary in
 * `admin-permissions.ts`.
 */
@Entity('admin_roles')
export class AdminRoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 80, unique: true })
  slug!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ type: 'varchar', length: 400, nullable: true })
  description!: string | null;

  /**
   * Seeded presets. System roles cannot be deleted; `super-admin` additionally cannot have
   * its permission set edited (see `AdminRolesService`), which guarantees at least one path
   * back into RBAC always exists.
   */
  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem!: boolean;

  @OneToMany(() => AdminRolePermissionEntity, (permission) => permission.role, { cascade: ['insert'] })
  permissions!: AdminRolePermissionEntity[];

  @OneToMany(() => AdminUserRoleEntity, (assignment) => assignment.role)
  assignments!: AdminUserRoleEntity[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
