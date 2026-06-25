import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { BillCategory, BillRecurrence, BillStatus } from '../../shared/enums/domain.enums';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';

@Entity('bills')
export class BillEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ type: 'varchar', length: 300 })
  name!: string;

  @Column({ type: 'enum', enum: BillCategory, default: BillCategory.OTHER })
  category!: BillCategory;

  @Column({ type: 'decimal', precision: 10, scale: 2, nullable: true })
  amount!: string | null;

  @Column({ name: 'due_date', type: 'date' })
  dueDate!: string;

  @Column({ name: 'is_recurring', type: 'boolean', default: false })
  isRecurring!: boolean;

  @Column({ type: 'enum', enum: BillRecurrence, nullable: true })
  recurrence!: BillRecurrence | null;

  @Column({ type: 'enum', enum: BillStatus, default: BillStatus.DUE })
  status!: BillStatus;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'paid_date', type: 'date', nullable: true })
  paidDate!: string | null;

  @Column({ name: 'receipt_key', type: 'varchar', length: 600, nullable: true })
  receiptKey!: string | null;

  @Column({ name: 'receipt_filename', type: 'varchar', length: 255, nullable: true })
  receiptFilename!: string | null;

  @Column({ name: 'receipt_mime_type', type: 'varchar', length: 120, nullable: true })
  receiptMimeType!: string | null;

  @Column({ name: 'receipt_size', type: 'bigint', nullable: true })
  receiptSize!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
