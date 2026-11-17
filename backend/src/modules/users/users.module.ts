import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { TermsAcceptanceEntity } from './entities/terms-acceptance.entity';
import { CareAuthorityConsentEntity } from './entities/care-authority-consent.entity';
import { UserGuideProgressEntity } from './entities/user-guide-progress.entity';
import { UserPreferencesEntity } from './entities/user-preferences.entity';
import { UserSecurityTokenEntity } from './entities/user-security-token.entity';
import { UserEntity } from './entities/user.entity';
import { SubscriptionEntity } from '../subscriptions/entities/subscription.entity';
import { AuditModule } from '../audit/audit.module';
import { MedicationScheduleModule } from '../medication-schedule/medication-schedule.module';

@Module({
  imports: [
    AuditModule,
    // A plain import, no `forwardRef`. That is the whole point of the schedule module being
    // a leaf: importing `MedicationsModule` here would close the cycle
    // `UsersModule → MedicationsModule → ProfilesModule → UsersModule`.
    MedicationScheduleModule,
    TypeOrmModule.forFeature([
      UserEntity,
      UserPreferencesEntity,
      UserGuideProgressEntity,
      TermsAcceptanceEntity,
      CareAuthorityConsentEntity,
      UserSecurityTokenEntity,
      SubscriptionEntity,
    ]),
  ],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
