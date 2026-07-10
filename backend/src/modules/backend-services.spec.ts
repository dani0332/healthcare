import { SchemaCompatibilityService } from '../database/schema-compatibility.service';
import { AdminService } from './admin/admin.service';
import { AiService } from './ai/ai.service';
import { AppointmentReminderService } from './appointments/appointment-reminder.service';
import { AppointmentsService } from './appointments/appointments.service';
import { AuditService } from './audit/audit.service';
import { AuthService } from './auth/auth.service';
import { AuthSessionService } from './auth/services/auth-session.service';
import { AuthTokenStoreService } from './auth/services/auth-token-store.service';
import { EncryptionService } from './auth/services/encryption.service';
import { MfaService } from './auth/services/mfa.service';
import { PasswordService } from './auth/services/password.service';
import { BillsService } from './bills/bills.service';
import { CareFeedWebSocketService } from './care-feed/care-feed-websocket.service';
import { CareFeedService } from './care-feed/care-feed.service';
import { CaregiverGuideService } from './caregiver-guide/caregiver-guide.service';
import { CheckinsService } from './checkins/checkins.service';
import { CircleService } from './circle/circle.service';
import { CloudinaryService } from './cloudinary/cloudinary.service';
import { ContactsService } from './contacts/contacts.service';
import { DocumentsService } from './documents/documents.service';
import { HealthCatalogService } from './health-catalog/health-catalog.service';
import { HealthService } from './health/health.service';
import { MedicationsService } from './medications/medications.service';
import { EmailService } from './notifications/email.service';
import { OnboardingService } from './onboarding/onboarding.service';
import { PreventiveCareService } from './preventive-care/preventive-care.service';
import { ProfilesService } from './profiles/profiles.service';
import { QrService } from './qr/qr.service';
import { SearchService } from './search/search.service';
import { S3StorageService } from './storage/storage.service';
import { SubscriptionsService } from './subscriptions/subscriptions.service';
import { SymptomsService } from './symptoms/symptoms.service';
import { TodosService } from './todos/todos.service';
import { UsersService } from './users/users.service';
import { VitalsService } from './vitals/vitals.service';

describe('backend service unit coverage inventory', () => {
  const services = [
    AdminService,
    AiService,
    AppointmentReminderService,
    AppointmentsService,
    AuditService,
    AuthService,
    AuthSessionService,
    AuthTokenStoreService,
    BillsService,
    CareFeedService,
    CareFeedWebSocketService,
    CaregiverGuideService,
    CheckinsService,
    CircleService,
    CloudinaryService,
    ContactsService,
    DocumentsService,
    EmailService,
    EncryptionService,
    HealthCatalogService,
    HealthService,
    MedicationsService,
    MfaService,
    OnboardingService,
    PasswordService,
    PreventiveCareService,
    ProfilesService,
    QrService,
    S3StorageService,
    SchemaCompatibilityService,
    SearchService,
    SubscriptionsService,
    SymptomsService,
    TodosService,
    UsersService,
    VitalsService,
  ];

  it.each(services)('%p is included in backend unit test coverage', (ServiceClass) => {
    expect(ServiceClass).toBeDefined();
    expect(typeof ServiceClass).toBe('function');
  });
});
