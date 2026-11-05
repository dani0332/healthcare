import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { ContactEntity } from '../../contacts/entities/contact.entity';
import { CareCircleMemberEntity } from '../../circle/entities/care-circle-member.entity';
import { AppointmentSeriesEntity } from './appointment-series.entity';
import { AppointmentSpecialtyEntity } from './appointment-specialty.entity';
import { AppointmentStatus } from '../appointment-status.enum';

@Entity('appointments')
export class AppointmentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ type: 'varchar', length: 300 })
  title!: string;

  @Column({ name: 'doctor_name', type: 'varchar', length: 200, nullable: true })
  doctorName!: string | null;

  @Column({ type: 'varchar', length: 100, nullable: true })
  specialty!: string | null;

  @Column({ name: 'specialty_id', type: 'uuid', nullable: true })
  specialtyId!: string | null;

  @ManyToOne(() => AppointmentSpecialtyEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'specialty_id' })
  specialtyRecord!: AppointmentSpecialtyEntity | null;

  @Column({ type: 'varchar', length: 300, nullable: true })
  location!: string | null;

  /**
   * The contact to reach about this visit.
   *
   * A reference rather than a copied name and number: a clinic that changes its number
   * should not leave older appointments holding the one it used to have.
   */
  @Column({ name: 'contact_id', type: 'uuid', nullable: true })
  contactId!: string | null;

  @ManyToOne(() => ContactEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'contact_id' })
  contact!: ContactEntity | null;

  /**
   * Who in the care circle is taking this appointment.
   *
   * A membership, not a user: the person going has to have access to this care profile, and
   * that is what membership records. Distinct from `contact`, which is the clinic's end of
   * the appointment rather than the family's.
   */
  @Column({ name: 'assigned_member_id', type: 'uuid', nullable: true })
  assignedMemberId!: string | null;

  @ManyToOne(() => CareCircleMemberEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'assigned_member_id' })
  assignedMember!: CareCircleMemberEntity | null;

  @Column({ name: 'appointment_date', type: 'timestamptz' })
  appointmentDate!: Date;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'reminder_sent', type: 'boolean', default: false })
  reminderSent!: boolean;

  /** Set when this appointment is one occurrence of a repeating series. */
  @Column({ name: 'series_id', type: 'uuid', nullable: true })
  seriesId!: string | null;

  @ManyToOne(() => AppointmentSeriesEntity, { nullable: true, onDelete: 'SET NULL' })
  @JoinColumn({ name: 'series_id' })
  series!: AppointmentSeriesEntity | null;

  /**
   * True once this occurrence has been edited on its own.
   *
   * Regenerating the series skips it, so moving one visit a week later is not quietly undone
   * by the next change to the rule.
   */
  @Column({ name: 'detached_from_series', type: 'boolean', default: false })
  detachedFromSeries!: boolean;

  @Column({ type: 'varchar', length: 20, default: AppointmentStatus.UPCOMING })
  status!: AppointmentStatus;

  @Column({ name: 'attachment_key', type: 'varchar', length: 600, nullable: true })
  attachmentKey!: string | null;

  @Column({ name: 'attachment_filename', type: 'varchar', length: 255, nullable: true })
  attachmentFilename!: string | null;

  @Column({ name: 'attachment_mime_type', type: 'varchar', length: 120, nullable: true })
  attachmentMimeType!: string | null;

  @Column({ name: 'attachment_size', type: 'bigint', nullable: true })
  attachmentSize!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
