import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity('appointment_specialties')
export class AppointmentSpecialtyEntity {
  @PrimaryGeneratedColumn('uuid')
  id!: string;

  @Column({ type: 'varchar', length: 120 })
  name!: string;

  @Column({ name: 'normalized_name', type: 'varchar', length: 120, unique: true })
  normalizedName!: string;
}
