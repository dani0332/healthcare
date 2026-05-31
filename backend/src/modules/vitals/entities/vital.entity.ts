import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { BloodSugarContext, BloodSugarUnit, VitalType } from '../../shared/enums/domain.enums';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('vitals')
export class VitalEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ name: 'vital_type', type: 'enum', enum: VitalType })
  vitalType!: VitalType;

  @Column({ name: 'measured_at', type: 'timestamptz' })
  measuredAt!: Date;

  @Column({ type: 'integer', nullable: true })
  systolic!: number | null;

  @Column({ type: 'integer', nullable: true })
  diastolic!: number | null;

  @Column({ name: 'heart_rate', type: 'integer', nullable: true })
  heartRate!: number | null;

  @Column({ name: 'blood_sugar_value', type: 'decimal', precision: 6, scale: 2, nullable: true })
  bloodSugarValue!: string | null;

  @Column({ name: 'blood_sugar_unit', type: 'enum', enum: BloodSugarUnit, nullable: true })
  bloodSugarUnit!: BloodSugarUnit | null;

  @Column({ name: 'blood_sugar_context', type: 'enum', enum: BloodSugarContext, nullable: true })
  bloodSugarContext!: BloodSugarContext | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'logged_by', type: 'uuid', nullable: true })
  loggedById!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'logged_by' })
  loggedBy!: UserEntity | null;

  @Column({ name: 'logged_by_name', type: 'varchar', length: 200, nullable: true })
  loggedByName!: string | null;
}
