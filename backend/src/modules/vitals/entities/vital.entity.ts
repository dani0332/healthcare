import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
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

  @Column({ name: 'weight_value', type: 'decimal', precision: 8, scale: 2, nullable: true })
  weightValue!: string | null;

  @Column({ name: 'weight_unit', type: 'varchar', length: 20, nullable: true })
  weightUnit!: string | null;

  @Column({ name: 'temperature_value', type: 'decimal', precision: 5, scale: 2, nullable: true })
  temperatureValue!: string | null;

  @Column({ name: 'temperature_unit', type: 'varchar', length: 10, nullable: true })
  temperatureUnit!: string | null;

  @Column({ name: 'oxygen_saturation', type: 'integer', nullable: true })
  oxygenSaturation!: number | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'logged_by', type: 'uuid', nullable: true })
  loggedById!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'logged_by' })
  loggedBy!: UserEntity | null;

  @Column({ name: 'logged_by_name', type: 'varchar', length: 200, nullable: true })
  loggedByName!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz', nullable: true })
  deletedAt!: Date | null;
}
