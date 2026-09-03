import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MedicationDoseEntity } from '../medications/entities/medication-dose.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { MedicationScheduleService } from './medication-schedule.service';

/**
 * A **leaf module**. It imports `TypeOrmModule.forFeature` and nothing else, and no feature
 * module may ever be added — `MedicationsModule` and `UsersModule` both depend on it, and
 * the moment it depends back on either, the cycle
 * `UsersModule → MedicationsModule → ProfilesModule → UsersModule` closes.
 *
 * The `forFeature` list looks short: the service joins `medication → care_profile → owner`
 * with only these two entities registered. That works because TypeORM resolves relations
 * from DataSource metadata rather than from this list, so adding `CareProfileEntity` or
 * `UserEntity` here would be noise. Recorded because it otherwise looks like an omission
 * and will get "fixed".
 */
@Module({
  imports: [TypeOrmModule.forFeature([MedicationEntity, MedicationDoseEntity])],
  providers: [MedicationScheduleService],
  exports: [MedicationScheduleService],
})
export class MedicationScheduleModule {}
