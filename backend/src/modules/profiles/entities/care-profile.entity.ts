import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { BloodType, CareProfileGender, CareProfileRelationship, CareSituation } from '../../shared/enums/domain.enums';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('care_profiles')
export class CareProfileEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner!: UserEntity;

  @Column({ name: 'full_name', type: 'varchar', length: 200 })
  fullName!: string;

  @Column({ name: 'is_self', type: 'boolean', default: false })
  isSelf!: boolean;

  @Column({ type: 'enum', enum: CareProfileRelationship, default: CareProfileRelationship.OTHER })
  relationship!: CareProfileRelationship;

  @Column({ type: 'enum', enum: CareProfileGender, default: CareProfileGender.PREFER_NOT_TO_SAY })
  gender!: CareProfileGender;

  @Column({ name: 'date_of_birth', type: 'date', nullable: true })
  dateOfBirth!: string | null;

  @Column({ name: 'blood_type', type: 'enum', enum: BloodType, default: BloodType.UNKNOWN })
  bloodType!: BloodType;

  @Column({ name: 'medical_conditions', type: 'text', array: true, default: () => "'{}'::text[]" })
  medicalConditions!: string[];

  @Column({ type: 'text', array: true, default: () => "'{}'::text[]" })
  allergies!: string[];

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'zip_code', type: 'varchar', length: 20, nullable: true })
  zipCode!: string | null;

  @Column({ name: 'care_situation', type: 'enum', enum: CareSituation, default: CareSituation.FAMILY })
  careSituation!: CareSituation;

  @Column({ name: 'emergency_contact_name', type: 'varchar', length: 200, nullable: true })
  emergencyContactName!: string | null;

  @Column({ name: 'emergency_contact_phone', type: 'varchar', length: 50, nullable: true })
  emergencyContactPhone!: string | null;

  @Column({ name: 'emergency_contact_relationship', type: 'varchar', length: 100, nullable: true })
  emergencyContactRelationship!: string | null;

  @Column({ name: 'preferred_hospital_name', type: 'varchar', length: 200, nullable: true })
  preferredHospitalName!: string | null;

  @Column({ name: 'preferred_hospital_location', type: 'varchar', length: 300, nullable: true })
  preferredHospitalLocation!: string | null;

  @Column({ name: 'preferred_language', type: 'varchar', length: 80, nullable: true })
  preferredLanguage!: string | null;

  /**
   * The emergency contacts after the first one, which lives in the three columns above.
   *
   * `showOnTag` is per contact so a family can keep a number on file without publishing it
   * to anyone who scans the tag. Absent means visible: every contact stored before the flag
   * existed was being published already.
   */
  @Column({ name: 'additional_emergency_contacts', type: 'jsonb', default: () => "'[]'::jsonb" })
  additionalEmergencyContacts!: { name: string; phone: string; relationship?: string | null; showOnTag?: boolean }[];

  @Column({ name: 'primary_care_doctor', type: 'varchar', length: 200, nullable: true })
  primaryCareDoctor!: string | null;

  @Column({ name: 'primary_care_doctor_phone', type: 'varchar', length: 50, nullable: true })
  primaryCareDoctorPhone!: string | null;

  @Column({ name: 'insurance_provider', type: 'varchar', length: 200, nullable: true })
  insuranceProvider!: string | null;

  @Column({ name: 'insurance_policy_number', type: 'varchar', length: 100, nullable: true })
  insurancePolicyNumber!: string | null;

  @Column({ name: 'pinned_notes', type: 'text', nullable: true })
  pinnedNotes!: string | null;

  @Column({ name: 'photo_key', type: 'varchar', length: 500, nullable: true })
  photoKey!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  /**
   * Set when the profile is over the allowance of a plan the owner chose to move down to.
   *
   * **Not a soft delete.** `deleted_at` means somebody asked for this record to be gone;
   * this means the record is intact and parked. An archived profile is still listed, still
   * readable, still exportable, and comes back the instant the plan can hold it again. The
   * two must stay separate columns or a downgrade becomes indistinguishable from a
   * deletion, which is the thing this whole feature exists to avoid.
   */
  @Column({ name: 'archived_at', type: 'timestamptz', nullable: true })
  archivedAt!: Date | null;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
