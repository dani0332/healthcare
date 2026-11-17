import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserEntity } from '../users/entities/user.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { StorageModule } from '../storage/storage.module';
import { AppointmentReminderService } from './appointment-reminder.service';
import { CalendarFeedController } from './calendar-feed.controller';
import { CalendarFeedService } from './calendar-feed.service';
import { AppointmentsController } from './appointments.controller';
import { AppointmentsService } from './appointments.service';
import { AppointmentEntity } from './entities/appointment.entity';
import { AppointmentSeriesEntity } from './entities/appointment-series.entity';
import { BillEntity } from '../bills/entities/bill.entity';
import { AppointmentReminderJobEntity } from './entities/appointment-reminder-job.entity';
import { AppointmentSpecialtyEntity } from './entities/appointment-specialty.entity';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AppointmentEntity, AppointmentSeriesEntity, AppointmentReminderJobEntity, AppointmentSpecialtyEntity, AuditLogEntity, BillEntity, CareCircleMemberEntity, ContactEntity, UserEntity]), ProfilesModule, NotificationsModule, StorageModule],
  controllers: [AppointmentsController, CalendarFeedController],
  providers: [AppointmentsService, CalendarFeedService, AppointmentReminderService],
  exports: [AppointmentsService],
})
export class AppointmentsModule {}
