import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SchemaCompatibilityService } from './database/schema-compatibility.service';
import { databaseConfig } from './config/database.config';
import { AiModule } from './modules/ai/ai.module';
import { AppointmentsModule } from './modules/appointments/appointments.module';
import { AdminModule } from './modules/admin/admin.module';
import { AdminAccessModule } from './modules/admin-access/admin-access.module';
import { EntitlementsModule } from './modules/entitlements/entitlements.module';
import { PlatformConfigModule } from './modules/platform-config/platform-config.module';
import { PlatformContentModule } from './modules/platform-content/platform-content.module';
import { AdminAuthModule } from './modules/admin-auth/admin-auth.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { BillsModule } from './modules/bills/bills.module';
import { CaregiverGuideModule } from './modules/caregiver-guide/caregiver-guide.module';
import { CareFeedModule } from './modules/care-feed/care-feed.module';
import { MessagingModule } from './modules/messaging/messaging.module';
import { TurnstileModule } from './modules/turnstile/turnstile.module';
import { ContactsModule } from './modules/contacts/contacts.module';
import { DocumentsModule } from './modules/documents/documents.module';
import { HealthModule } from './modules/health/health.module';
import { HealthCatalogModule } from './modules/health-catalog/health-catalog.module';
import { MedicationsModule } from './modules/medications/medications.module';
import { OnboardingModule } from './modules/onboarding/onboarding.module';
import { PreventiveCareModule } from './modules/preventive-care/preventive-care.module';
import { ProfilesModule } from './modules/profiles/profiles.module';
import { QrModule } from './modules/qr/qr.module';
import { CheckinsModule } from './modules/checkins/checkins.module';
import { CircleModule } from './modules/circle/circle.module';
import { SearchModule } from './modules/search/search.module';
import { SymptomsModule } from './modules/symptoms/symptoms.module';
import { SubscriptionsModule } from './modules/subscriptions/subscriptions.module';
import { TodosModule } from './modules/todos/todos.module';
import { UsersModule } from './modules/users/users.module';
import { VitalsModule } from './modules/vitals/vitals.module';
import { SupportModule } from './modules/support/support.module';
import { WaitlistModule } from './modules/waitlist/waitlist.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: '.env',
    }),
    TypeOrmModule.forRootAsync(databaseConfig()),
    AdminModule,
    AdminAuthModule,
    AdminAccessModule,
    PlatformConfigModule,
    PlatformContentModule,
    EntitlementsModule,
    AiModule,
    AuditModule,
    HealthModule,
    HealthCatalogModule,
    ProfilesModule,
    AppointmentsModule,
    BillsModule,
    CareFeedModule,
    MessagingModule,
    TurnstileModule,
    ContactsModule,
    DocumentsModule,
    CircleModule,
    SearchModule,
    MedicationsModule,
    CheckinsModule,
    SymptomsModule,
    SubscriptionsModule,
    PreventiveCareModule,
    QrModule,
    TodosModule,
    VitalsModule,
    WaitlistModule,
    SupportModule,
    CaregiverGuideModule,
    OnboardingModule,
    UsersModule,
    AuthModule,
  ],
  providers: [SchemaCompatibilityService],
})
export class AppModule {}
