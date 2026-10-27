import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { CareProfileEntity } from './care-profile.entity';

/**
 * A role, and the permissions it grants, inside one care profile.
 *
 * Every row belongs to one profile. The built-in roles — Admin, Editor, Caregiver, Viewer —
 * live in code, and a row carrying one of their slugs is that profile's override of what it
 * grants. A row with any other slug is a custom role, which is what lets a family define
 * "weekend carer" without it appearing on anyone else's profile.
 *
 * `permissions` holds keys from the code-owned vocabulary in `profile-permissions.ts`.
 * Storing unknown keys is harmless: resolution filters them, so a role naming a module that
 * has since been removed degrades to not granting it rather than throwing.
 */
@Entity('profile_roles')
export class ProfileRoleEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  /**
   * Stable identifier within its scope. System slugs match the legacy `CircleMemberRole`
   * values, which is what lets a member invited before roles existed resolve to the same
   * access they already had.
   */
  @Column({ type: 'varchar', length: 60 })
  slug!: string;

  @Column({ type: 'varchar', length: 100 })
  name!: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  description!: string | null;

  /** True for an override of a built-in role: it resets to the code defaults rather than being deleted. */
  @Column({ name: 'is_system', type: 'boolean', default: false })
  isSystem!: boolean;

  @Column({ type: 'jsonb', default: () => `'[]'::jsonb` })
  permissions!: string[];

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
