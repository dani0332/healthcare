import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AdminUserEntity } from '../admin-access/entities/admin-user.entity';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ProfileRoleEntity } from '../profiles/entities/profile-role.entity';
import { UserEntity } from '../users/entities/user.entity';
import { AdminMessagingController } from './admin-messaging.controller';
import { ConversationParticipantEntity } from './entities/conversation-participant.entity';
import { ConversationEntity } from './entities/conversation.entity';
import { MessageEntity } from './entities/message.entity';
import { MessagingController } from './messaging.controller';
import { MessagingService } from './messaging.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ConversationEntity,
      ConversationParticipantEntity,
      MessageEntity,
      UserEntity,
      AdminUserEntity,
      AuditLogEntity,
      ProfileRoleEntity,
    ]),
  ],
  controllers: [MessagingController, AdminMessagingController],
  providers: [MessagingService],
  exports: [MessagingService],
})
export class MessagingModule {}
