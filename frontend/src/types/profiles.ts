export type CareProfileRelationship =
  | 'parent'
  | 'spouse'
  | 'sibling'
  | 'child'
  | 'friend'
  | 'other'
  | 'self';

export type CareProfileGender = 'male' | 'female' | 'non-binary' | 'prefer_not_to_say';

export type BloodType =
  | 'A+'
  | 'A-'
  | 'B+'
  | 'B-'
  | 'AB+'
  | 'AB-'
  | 'O+'
  | 'O-'
  | 'unknown';

export type CareSituation = 'independent' | 'family' | 'professional' | 'facility';
export type CareProfileAccessRole = 'admin' | 'editor' | 'caregiver' | 'viewer';

export type CareProfileEmergencyContact = {
  name: string;
  phone: string;
  relationship?: string | null;
  /** Whether this contact is published on the LunaTag. Absent means yes. */
  showOnTag?: boolean;
};

export type CareProfile = {
  id: string;
  ownerId: string;
  accessRole: CareProfileAccessRole;
  canEdit: boolean;
  canManageCircle: boolean;
  fullName: string;
  /**
   * Parked by a downgrade: readable and exportable, not editable.
   *
   * The server strips every write permission from an archived profile, so `canEdit` is
   * already false and nothing can be saved against it. This flag is what lets the UI say
   * *why* rather than presenting a screen of dead buttons.
   */
  isArchived: boolean;
  archivedAt: string | null;
  isSelf: boolean;
  relationship: CareProfileRelationship;
  gender: CareProfileGender;
  dateOfBirth: string | null;
  bloodType: BloodType;
  medicalConditions: string[];
  allergies: string[];
  notes: string | null;
  zipCode: string | null;
  careSituation: CareSituation;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  emergencyContactRelationship: string | null;
  preferredHospitalName: string | null;
  preferredHospitalLocation: string | null;
  preferredLanguage: string | null;
  additionalEmergencyContacts: CareProfileEmergencyContact[];
  primaryCareDoctor: string | null;
  primaryCareDoctorPhone: string | null;
  insuranceProvider: string | null;
  insurancePolicyNumber: string | null;
  pinnedNotes: string | null;
  photoUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CareProfileListItem = CareProfile;

export type CareProfileSummary = Pick<
  CareProfile,
  | 'id'
  | 'fullName'
  | 'isArchived'
  | 'isSelf'
  | 'relationship'
  | 'dateOfBirth'
  | 'photoUrl'
  | 'gender'
  | 'careSituation'
  | 'bloodType'
>;

export type CareProfileCreateInput = {
  fullName: string;
  isSelf?: boolean;
  relationship?: CareProfileRelationship;
  gender?: CareProfileGender;
  dateOfBirth?: string;
  bloodType?: BloodType;
  medicalConditions?: string[];
  allergies?: string[];
  notes?: string;
  zipCode?: string;
  careSituation?: CareSituation;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  emergencyContactRelationship?: string;
  preferredHospitalName?: string;
  preferredHospitalLocation?: string;
  preferredLanguage?: string;
  additionalEmergencyContacts?: CareProfileEmergencyContact[];
  primaryCareDoctor?: string;
  primaryCareDoctorPhone?: string;
  insuranceProvider?: string;
  insurancePolicyNumber?: string;
  pinnedNotes?: string;
};

export type CareProfileUpdateInput = Partial<CareProfileCreateInput>;

export type CareProfilePhotoResponse = CareProfile;
