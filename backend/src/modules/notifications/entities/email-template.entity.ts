import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';
import type { EmailTemplateContent } from '../email-templates.registry';

/**
 * An admin's override of one email's copy.
 *
 * A row exists only once someone has edited that template; everything else falls back to
 * the defaults in the registry. That makes "reset to default" a delete rather than a copy,
 * and means a template added in code ships with its own wording without a data migration.
 *
 * The key is the primary key and is not a foreign key to anything — it is a code-owned
 * identifier from the registry. A row whose key is no longer in the registry is ignored
 * rather than throwing, because stored rows outlive the code that wrote them.
 */
@Entity('email_templates')
export class EmailTemplateEntity {
  @PrimaryColumn({ type: 'varchar', length: 100 })
  key!: string;

  /**
   * The edited copy, stored whole rather than column-per-field.
   *
   * The shape is the registry's `EmailTemplateContent`, which already has optional parts
   * and nested sections; spreading that across columns would mean a migration every time a
   * template gains a paragraph.
   */
  @Column({ type: 'jsonb' })
  content!: EmailTemplateContent;

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedByAdminId!: string | null;

  @Column({ name: 'updated_by_email', type: 'varchar', length: 255, nullable: true })
  updatedByEmail!: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
