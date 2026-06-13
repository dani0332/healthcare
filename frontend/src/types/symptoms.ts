export type SymptomEntry = {
  id: string;
  profileId: string;
  profileName: string | null;
  symptom: string;
  severity: number | null;
  duration: string | null;
  notes: string | null;
  occurredAt: string;
  photoPath: string | null;
  photoUrl: string | null;
  loggedById: string | null;
  loggedByName: string | null;
  createdAt: string;
};

export type SymptomsListQuery = {
  profileId?: string;
  from?: string;
  to?: string;
};

export type SymptomsCreateInput = {
  profileId: string;
  symptom: string;
  severity: number;
  duration?: string;
  notes?: string;
  occurredAt: string;
};

export type SymptomPhotoUrlResponse = {
  photoPath: string;
  url: string;
};
