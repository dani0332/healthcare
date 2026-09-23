import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * An **override** of a code-defined default. Absence of a row means "use the default", so
 * resetting a setting is a delete rather than a write of a remembered original.
 *
 * The value is jsonb because the registry supports numbers, booleans, and strings; the
 * definition decides how it is read back.
 */
@Entity('platform_settings')
export class PlatformSettingEntity {
  @PrimaryColumn({ type: 'varchar', length: 120 })
  key!: string;

  @Column({ type: 'jsonb' })
  value!: unknown;

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedByAdminId!: string | null;

  @Column({ name: 'updated_by_email', type: 'varchar', length: 255, nullable: true })
  updatedByEmail!: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
