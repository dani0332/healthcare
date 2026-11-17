import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { JwtModule } from '@nestjs/jwt';
import { jwtConfig } from '../../config/jwt.config';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { ProfileRoleEntity } from '../profiles/entities/profile-role.entity';
import { QrVisibilityEntity } from '../qr/entities/qr-visibility.entity';
import { WellWishEntity } from '../well-wishes/entities/well-wish.entity';
import { CareFeedController } from './care-feed.controller';
import { CareFeedService } from './care-feed.service';
import { CareFeedWebSocketGateway } from './care-feed-websocket.gateway';
import { CareFeedWebSocketService } from './care-feed-websocket.service';
import { CareFeedNoteEntity } from './entities/care-feed-note.entity';
import { PlatformConfigModule } from '../platform-config/platform-config.module';

@Module({
  imports: [PlatformConfigModule, 
    TypeOrmModule.forFeature([
      CareFeedNoteEntity,
      CareCircleMemberEntity,
      CareProfileEntity,
      QrVisibilityEntity,
      WellWishEntity,
      AuditLogEntity,
      ProfileRoleEntity,
    ]),
    ProfilesModule,
    JwtModule.registerAsync(jwtConfig()),
  ],
  controllers: [CareFeedController],
  providers: [CareFeedService, CareFeedWebSocketGateway, CareFeedWebSocketService],
  exports: [CareFeedService, CareFeedWebSocketService],
})
export class CareFeedModule {}
