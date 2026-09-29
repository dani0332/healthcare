import { forwardRef, Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfilesModule } from '../profiles/profiles.module';
import { PreventiveCareController } from './preventive-care.controller';
import { PreventiveCareService } from './preventive-care.service';
import { PreventiveCareEntity } from './entities/preventive-care.entity';
import { PlatformContentModule } from '../platform-content/platform-content.module';

@Module({
  imports: [PlatformContentModule, TypeOrmModule.forFeature([PreventiveCareEntity, AuditLogEntity]), forwardRef(() => ProfilesModule)],
  controllers: [PreventiveCareController],
  providers: [PreventiveCareService],
  exports: [PreventiveCareService],
})
export class PreventiveCareModule {}
