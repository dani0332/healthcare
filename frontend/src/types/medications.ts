export type Medication = {
  id: string;
  profileId: string;
  profileName: string | null;
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribingDoctor: string | null;
  pharmacy: string | null;
  refillDate: string | null;
  startDate: string | null;
  endDate: string | null;
  refillsRemaining: number | null;
  prescriptionNumber: string | null;
  uses: string | null;
  sideEffects: string | null;
  notes: string | null;
  attachmentName: string | null;
  attachmentMimeType: string | null;
  attachmentSize: number | null;
  attachmentUrl: string | null;
  isActive: boolean;
  needsReview: boolean;
  createdAt: string;
  updatedAt: string;
};

export type MedicationCreateInput = {
  profileId: string;
  name: string;
  dosage?: string;
  frequency?: string;
  prescribingDoctor?: string;
  pharmacy?: string;
  refillDate?: string;
  startDate?: string;
  endDate?: string;
  refillsRemaining?: number | null;
  prescriptionNumber?: string;
  uses?: string;
  sideEffects?: string;
  notes?: string;
  isActive?: boolean;
  needsReview?: boolean;
};

export type MedicationUpdateInput = Partial<MedicationCreateInput>;

export type MedicationStatusInput = {
  isActive: boolean;
};

export type MedicationQuery = {
  profileId?: string;
  isActive?: boolean;
};

export type MedicationImportItem = {
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribingDoctor: string | null;
  pharmacy: string | null;
  refillDate: string | null;
  refillsRemaining: number | null;
  prescriptionNumber: string | null;
  uses: string | null;
  sideEffects: string | null;
  notes: string | null;
  needsReview: boolean;
  isActive: boolean;
};

export type MedicationImportInput = {
  profileId: string;
  medications: MedicationImportItem[];
  csvSizeBytes?: number;
};

export type MedicationImportResponse = {
  imported: number;
  skippedDuplicates: number;
  firstNeedsReviewMedicationId: string | null;
};

export type MedicationDose = {
  id: string;
  takenAt: string | null;
  notes: string | null;
};

export type MedicationDoseHistoryRow = {
  id: string;
  medicationId: string;
  profileId: string;
  scheduledDate: string;
  taken: boolean;
  skipReason: string | null;
  takenAt: string | null;
};

export type MedicationDoseHistoryResponse = {
  doses: MedicationDoseHistoryRow[];
};

export type MedicationTodayDoseCountResponse = {
  count: number;
};

export type MedicationTodayDosesResponse = {
  doses: MedicationDose[];
};

export type MedicationDoseInput = {
  takenAt: string;
  notes?: string;
};

export type MedicationInteractionWarning = {
  medication1: string;
  medication2: string;
  medication1Id: string;
  medication2Id: string;
  severity: 'mild' | 'moderate' | 'severe';
  description: string;
  source: 'OpenFDA';
};

export type MedicationInteractionResponse = {
  interactions: MedicationInteractionWarning[];
};

export type MedicationDetailsResponse = {
  uses: string;
  sideEffects: string;
};
