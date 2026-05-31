import { Column, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Unique } from 'typeorm';
import { CheckinAppetite, CheckinMood, CheckinQuality } from '../../shared/enums/domain.enums';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('daily_checkins')
@Unique('uq_daily_checkins_profile_id_checkin_date', ['profileId', 'checkinDate'])
export class DailyCheckinEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ name: 'checkin_date', type: 'date' })
  checkinDate!: string;

  @Column({ name: 'feeling_score', type: 'smallint', nullable: true })
  feelingScore!: number | null;

  @Column({ name: 'medications_taken', type: 'boolean', nullable: true })
  medicationsTaken!: boolean | null;

  @Column({ type: 'enum', enum: CheckinAppetite, nullable: true })
  appetite!: CheckinAppetite | null;

  @Column({ name: 'sleep_quality', type: 'enum', enum: CheckinQuality, nullable: true })
  sleepQuality!: CheckinQuality | null;

  @Column({ type: 'enum', enum: CheckinMood, nullable: true })
  mood!: CheckinMood | null;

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
