import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { AuthModule } from '../auth/auth.module';
import { NotificationsModule } from '../notifications/notifications.module';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { ProfileRoleEntity } from '../profiles/entities/profile-role.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { UsersModule } from '../users/users.module';
import { UserEntity } from '../users/entities/user.entity';
import { CircleController } from './circle.controller';
import { CirclePublicController } from './circle-public.controller';
import { CircleService } from './circle.service';
import { CareCircleMemberEntity } from './entities/care-circle-member.entity';
import { EntitlementsModule } from '../entitlements/entitlements.module';

@Module({
  imports: [EntitlementsModule, 
    TypeOrmModule.forFeature([CareCircleMemberEntity, AuditLogEntity, CareProfileEntity, ProfileRoleEntity, UserEntity]),
    AuthModule,
    ProfilesModule,
    NotificationsModule,
    UsersModule,
  ],
  controllers: [CircleController, CirclePublicController],
  providers: [CircleService],
  exports: [CircleService],
})
export class CircleModule {}
