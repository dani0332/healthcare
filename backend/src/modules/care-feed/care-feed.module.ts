import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { CareCircleMemberEntity } from '../circle/entities/care-circle-member.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { QrVisibilityEntity } from '../qr/entities/qr-visibility.entity';
import { WellWishEntity } from '../well-wishes/entities/well-wish.entity';
import { CareFeedController } from './care-feed.controller';
import { CareFeedService } from './care-feed.service';
import { CareFeedNoteEntity } from './entities/care-feed-note.entity';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      CareFeedNoteEntity,
      CareCircleMemberEntity,
      CareProfileEntity,
      QrVisibilityEntity,
      WellWishEntity,
      AuditLogEntity,
    ]),
    ProfilesModule,
  ],
  controllers: [CareFeedController],
  providers: [CareFeedService],
  exports: [CareFeedService],
})
export class CareFeedModule {}
