import { Column, CreateDateColumn, DeleteDateColumn, Entity, JoinColumn, ManyToOne, PrimaryGeneratedColumn, UpdateDateColumn } from 'typeorm';
import { CareProfileEntity } from '../../profiles/entities/care-profile.entity';
import { ContactCategory, ContactType } from '../../shared/enums/domain.enums';
import { UserEntity } from '../../users/entities/user.entity';

@Entity('contacts')
export class ContactEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ name: 'owner_id', type: 'uuid' })
  ownerId!: string;

  @ManyToOne(() => UserEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'owner_id' })
  owner!: UserEntity;

  @Column({ name: 'profile_id', type: 'uuid', nullable: true })
  profileId!: string | null;

  @ManyToOne(() => CareProfileEntity, { onDelete: 'CASCADE', nullable: true })
  @JoinColumn({ name: 'profile_id' })
  profile!: CareProfileEntity | null;

  @Column({ type: 'varchar', length: 40, default: ContactCategory.GENERAL })
  category!: ContactCategory;

  /**
   * Which shape this row is.
   *
   * An organization has no first or last name; it has a name it trades under, which lives in
   * `organization`. A database CHECK keeps one or the other populated.
   */
  @Column({ name: 'contact_type', type: 'varchar', length: 20, default: ContactType.INDIVIDUAL })
  contactType!: ContactType;

  /** Null for an organization. */
  @Column({ name: 'first_name', type: 'varchar', length: 120, nullable: true })
  firstName!: string | null;

  // Kept write-only until every deployed database has relaxed the legacy column.
  @Column({ name: 'name', type: 'varchar', length: 200, nullable: true, select: false })
  legacyName!: string | null;

  @Column({ name: 'last_name', type: 'varchar', length: 120, nullable: true })
  lastName!: string | null;

  @Column({ type: 'varchar', length: 200, nullable: true })
  organization!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  title!: string | null;

  @Column({ type: 'varchar', length: 50, nullable: true })
  phone!: string | null;

  @Column({ name: 'phone_alt', type: 'varchar', length: 50, nullable: true })
  phoneAlt!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  email!: string | null;

  @Column({ type: 'text', nullable: true })
  address!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  city!: string | null;

  @Column({ type: 'varchar', length: 120, nullable: true })
  state!: string | null;

  @Column({ type: 'varchar', length: 20, nullable: true })
  zip!: string | null;

  @Column({ type: 'text', nullable: true })
  notes!: string | null;

  @Column({ name: 'is_favorite', type: 'boolean', default: false })
  isFavorite!: boolean;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @DeleteDateColumn({ name: 'deleted_at', type: 'timestamptz' })
  deletedAt!: Date | null;
}
