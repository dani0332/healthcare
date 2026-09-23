import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

export type ContentBlockStatus = 'draft' | 'published';

/**
 * Editable copy for a public page or an in-app notice.
 *
 * Draft and published bodies are separate columns rather than separate rows, because the
 * public site only ever reads `body` and never has to filter by status — a half-finished
 * edit to the privacy policy cannot leak to users by way of a missing `WHERE` clause.
 */
@Entity('content_blocks')
export class ContentBlockEntity {
  @PrimaryColumn({ type: 'varchar', length: 120 })
  slug!: string;

  @Column({ type: 'varchar', length: 200 })
  title!: string;

  /** The live copy. Markdown. Empty until first publish. */
  @Column({ type: 'text', default: '' })
  body!: string;

  /** Work in progress. Never served publicly. */
  @Column({ name: 'draft_body', type: 'text', default: '' })
  draftBody!: string;

  @Column({ type: 'varchar', length: 20, default: 'draft' })
  status!: ContentBlockStatus;

  @Column({ name: 'published_at', type: 'timestamptz', nullable: true })
  publishedAt!: Date | null;

  @Column({ name: 'updated_by_admin_id', type: 'uuid', nullable: true })
  updatedByAdminId!: string | null;

  @Column({ name: 'updated_by_email', type: 'varchar', length: 255, nullable: true })
  updatedByEmail!: string | null;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
