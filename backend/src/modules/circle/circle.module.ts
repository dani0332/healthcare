import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { NotificationsModule } from '../notifications/notifications.module';
import { ProfilesModule } from '../profiles/profiles.module';
import { CircleController } from './circle.controller';
import { CircleService } from './circle.service';
import { CareCircleMemberEntity } from './entities/care-circle-member.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([CareCircleMemberEntity, AuditLogEntity]),
    ProfilesModule,
    NotificationsModule,
  ],
  controllers: [CircleController],
  providers: [CircleService],
  exports: [CircleService],
})
export class CircleModule {}
