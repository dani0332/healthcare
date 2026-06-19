import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AppointmentEntity } from '../appointments/entities/appointment.entity';
import { MedicationEntity } from '../medications/entities/medication.entity';
import { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import { AiController } from './ai.controller';
import { AiService } from './ai.service';
import { AiConversationEntity } from './entities/ai-conversation.entity';

@Module({
  imports: [TypeOrmModule.forFeature([AiConversationEntity, CareProfileEntity, MedicationEntity, AppointmentEntity])],
  controllers: [AiController],
  providers: [AiService],
})
export class AiModule {}
