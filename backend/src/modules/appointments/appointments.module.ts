import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage/storage.module';
import { AppointmentReminderService } from './appointment-reminder.service';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { AppointmentEntity } from './entities/appointment.entity';
import { AppointmentReminderJobEntity } from './entities/appointment-reminder-job.entity';
import { AppointmentSpecialtyEntity } from './entities/appointment-specialty.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AppointmentEntity, AppointmentReminderJobEntity, AppointmentSpecialtyEntity, AuditLogEntity]), ProfilesModule, NotificationsModule, StorageModule],
  controllers: [AppointmentsController],
  providers: [AppointmentsService, AppointmentReminderService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
