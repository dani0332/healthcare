import { Column, CreateDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn, Unique } from 'typeorm';
import { CircleMemberRole, CircleMemberStatus } from '../../shared/enums/domain.enums';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('care_circle_members')
@Unique('uq_care_circle_members_invite_token', ['inviteToken'])
export class CareCircleMemberEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'profile_id', type: 'uuid' })
  profileId!: string;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId!: string | null;

  @ManyToOne(() => UserEntity, { onDelete: 'SET NULL' })
  @JoinColumn({ name: 'user_id' })
  user!: UserEntity | null;

  @Column({ type: 'varchar', length: 255 })
  email!: string;

  @Column({ name: 'full_name', type: 'varchar', length: 200 })
  fullName!: string;

  @Column({ type: 'enum', enum: CircleMemberRole })
  role!: CircleMemberRole;

  /**
   * The role row granting this member's permissions.
   *
   * Null for everyone invited before roles became rows: resolution falls back to the enum
   * above and the matching system role's defaults, so existing access is unchanged.
   */
  @Column({ name: 'role_id', type: 'uuid', nullable: true })
  roleId!: string | null;

  @Column({ type: 'varchar', length: 20, default: CircleMemberStatus.PENDING })
  status!: CircleMemberStatus;

  @Column({ name: 'invite_token', type: 'varchar', length: 500, nullable: true })
  inviteToken!: string | null;

  @Column({ name: 'invite_group_token', type: 'varchar', length: 500, nullable: true })
  inviteGroupToken!: string | null;

  @Column({ name: 'invite_expires_at', type: 'timestamptz', nullable: true })
  inviteExpiresAt!: Date | null;

  @Column({ name: 'invite_accepted', type: 'boolean', default: false })
  inviteAccepted!: boolean;

  @Column({ name: 'invite_accepted_at', type: 'timestamptz', nullable: true })
  inviteAcceptedAt!: Date | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
