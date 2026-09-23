import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

/**
 * A whole caregiver-guide document stored as one JSON blob.
 *
 * The guide is nested — categories containing checklist items, each with several prose
 * fields — and shredding that into relational tables would buy nothing: it is only ever read
 * whole, never queried by item. One row per document keeps an edit atomic, so a partially
 * saved category can never be served.
 *
 * `key` is `checklist` or `resources`, matching the two exports in
 * `caregiver-guide.content.ts`, which remains the seed and the fallback.
 */
@Entity('guide_documents')
export class GuideDocumentEntity {
  @PrimaryColumn({ type: 'varchar', length: 60 })
  key!: string;

  @Column({ type: 'jsonb' })
  content!: unknown;

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedByAdminId!: string | null;

  @Column({ name: 'updated_by_email', type: 'varchar', length: 255, nullable: true })
  updatedByEmail!: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
