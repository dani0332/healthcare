import { Column, CreateDateColumn, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn, UpdateDateColumn, Unique } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';

@Entity('qr_visibility')
@Unique('uq_qr_visibility_profile_id', ['profileId'])
@Unique('uq_qr_visibility_emergency_token', ['emergencyToken'])
export class QrVisibilityEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @OneToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ name: 'emergency_token', type: 'varchar', length: 500 })
  emergencyToken!: string;

  @Column({ name: 'show_age', type: 'boolean', default: false })
  showAge!: boolean;

  @Column({ name: 'show_date_of_birth', type: 'boolean', default: false })
  showDateOfBirth!: boolean;

  @Column({ name: 'show_blood_type', type: 'boolean', default: false })
  showBloodType!: boolean;

  @Column({ name: 'show_medical_conditions', type: 'boolean', default: false })
  showMedicalConditions!: boolean;

  @Column({ name: 'show_allergies', type: 'boolean', default: false })
  showAllergies!: boolean;

  @Column({ name: 'show_medications', type: 'boolean', default: false })
  showMedications!: boolean;

  @Column({ name: 'show_medical_directives', type: 'boolean', default: false })
  showMedicalDirectives!: boolean;

  @Column({ name: 'show_prescribing_doctors', type: 'boolean', default: false })
  showPrescribingDoctors!: boolean;

  @Column({ name: 'show_pharmacy', type: 'boolean', default: false })
  showPharmacy!: boolean;

  @Column({ name: 'show_emergency_contact_name', type: 'boolean', default: false })
  showEmergencyContactName!: boolean;

  @Column({ name: 'show_emergency_contact_phone', type: 'boolean', default: false })
  showEmergencyContactPhone!: boolean;

  @Column({ name: 'show_primary_care_doctor', type: 'boolean', default: false })
  showPrimaryCareDoctor!: boolean;

  @Column({ name: 'show_insurance', type: 'boolean', default: false })
  showInsurance!: boolean;

  @Column({ name: 'show_pinned_notes', type: 'boolean', default: false })
  showPinnedNotes!: boolean;

  @Column({ name: 'show_preferred_hospital', type: 'boolean', default: false })
  showPreferredHospital!: boolean;

  @Column({ name: 'show_preferred_language', type: 'boolean', default: false })
  showPreferredLanguage!: boolean;

  @Column({ name: 'show_additional_emergency_contacts', type: 'boolean', default: false })
  showAdditionalEmergencyContacts!: boolean;

  @Column({ name: 'preferred_hospital_name', type: 'varchar', length: 200, nullable: true })
  preferredHospitalName!: string | null;

  @Column({ name: 'preferred_hospital_location', type: 'varchar', length: 300, nullable: true })
  preferredHospitalLocation!: string | null;

  @Column({ name: 'language', type: 'varchar', length: 80, nullable: true })
  language!: string | null;

  @Column({ name: 'extra_emergency_contacts', type: 'jsonb', default: () => "'[]'::jsonb" })
  extraEmergencyContacts!: { name: string; phone: string; relationship?: string | null }[];

  @Column({ name: 'well_wishes_enabled', type: 'boolean', default: false })
  wellWishesEnabled!: boolean;

  @Column({ name: 'public_slug', type: 'varchar', length: 100, nullable: true })
  publicSlug!: string | null;

  @Column({ name: 'public_page_bio', type: 'text', nullable: true })
  publicPageBio!: string | null;

  /** When the owner was last emailed about this tag being opened. Null until the first email. */
  @Column({ name: 'access_notified_at', type: 'timestamptz', nullable: true })
  accessNotifiedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
