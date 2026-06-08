import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { databaseConfig } from './config/database.config';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { AuthModule } from './modules/auth/auth.module';
import { CaregiverGuideModule } from './modules/caregiver-guide/caregiver-guide.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { HealthModule } from './modules/health/health.module';
import { MedicationsModule } from './modules/medications/medications.module';
import { OnboardingModule } from './modules/onboarding/onboarding.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { TodosModule } from './modules/todos/todos.module';
import { UsersModule } from './modules/users/users.module';
import { VitalsModule } from './modules/vitals/vitals.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync(databaseConfig()),
    HealthModule,
    ProfilesModule,
    AppointmentsModule,
    DocumentsModule,
    MedicationsModule,
    TodosModule,
    VitalsModule,
    CaregiverGuideModule,
    OnboardingModule,
    UsersModule,
    AuthModule,
  ],
})
export class AppModule {}
