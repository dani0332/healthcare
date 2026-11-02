import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EmailTemplateService } from './email-template.service';
import { EmailTemplateEntity } from './entities/email-template.entity';
import { AdminEmailTemplatesController } from './admin-email-templates.controller';
import { EmailService } from './email.service';
import { NotificationReadEntity } from './entities/notification-read.entity';
import { NotificationReadsController } from './notification-reads.controller';
import { NotificationReadsService } from './notification-reads.service';
import { ProfilesModule } from '../profiles/profiles.module';

@Module({
  imports: [TypeOrmModule.forFeature([EmailTemplateEntity, NotificationReadEntity]), ProfilesModule],
  controllers: [AdminEmailTemplatesController, NotificationReadsController],
  providers: [EmailService, EmailTemplateService, NotificationReadsService],
  exports: [EmailService, EmailTemplateService, NotificationReadsService],
})
export class NotificationsModule {}
