import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { UserEntity } from './user.entity';

/**
 * A record that someone attested to having authority over a care recipient's health data.
 *
 * Kept apart from `TermsAcceptanceEntity` on purpose: that one records agreement to how
 * Welluna operates, this one records a claim about the person's relationship to the care
 * recipient. They are asked at the same moment but they are not the same promise, and only
 * one of them is the answer to "on what basis was this profile created".
 */
@Entity('care_authority_consents')
export class CareAuthorityConsentEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'user_id', type: 'uuid' })
  userId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity;

  /** Which wording was on screen. A reworded consent is a new row, not an edit. */
  @Column({ name: 'consent_version', type: 'varchar', length: 50 })
  consentVersion!: string;

  @CreateDateColumn({ name: 'accepted_at', type: 'timestamptz' })
  acceptedAt!: Date;

  @Column({ name: 'ip_address', type: 'varchar', length: 45, nullable: true })
  ipAddress!: string | null;

  @Column({ name: 'user_agent', type: 'varchar', length: 500, nullable: true })
  userAgent!: string | null;
}
