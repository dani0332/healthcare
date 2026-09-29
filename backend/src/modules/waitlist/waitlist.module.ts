import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { PlatformConfigModule } from '../platform-config/platform-config.module';
import { WaitlistEntryEntity } from './entities/waitlist-entry.entity';
import { WaitlistAdminController } from './waitlist-admin.controller';
import { WaitlistAdminService } from './waitlist-admin.service';
import { WaitlistController } from './waitlist.controller';
import { WaitlistService } from './waitlist.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([WaitlistEntryEntity, AuditLogEntity]),
    NotificationsModule,
    // For the `customer_waitlist` kill switch. `PlatformConfigModule` is a leaf module, so
    // importing it here adds no transitive dependency.
    PlatformConfigModule,
  ],
  controllers: [WaitlistController, WaitlistAdminController],
  providers: [WaitlistService, WaitlistAdminService],
  exports: [WaitlistService, WaitlistAdminService],
})
export class WaitlistModule {}
