import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { AppointmentEntity } from './entities/appointment.entity';
import { AppointmentSpecialtyEntity } from './entities/appointment-specialty.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AppointmentEntity, AppointmentSpecialtyEntity, AuditLogEntity]), ProfilesModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
