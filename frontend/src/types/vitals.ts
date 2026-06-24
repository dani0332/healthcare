export type VitalType =
  | 'blood_pressure'
  | 'blood_sugar'
  | 'weight'
  | 'spo2'
  | 'oxygen'
  | 'temperature'
  | 'heart_rate';

export type BloodSugarUnit = 'mg/dL' | 'mmol/L';
export type BloodSugarContext = 'fasting' | 'post_meal' | 'random';

export type VitalClassificationTone = 'green' | 'amber' | 'red' | 'blue' | 'purple' | 'slate';

export type VitalClassification = {
  bucket: string;
  label: string;
  tone: VitalClassificationTone;
};

export type Vital = {
  id: string;
  profileId: string;
  vitalType: VitalType;
  measuredAt: string;
  systolic: number | null;
  diastolic: number | null;
  heartRate: number | null;
  bloodSugarValue: number | null;
  bloodSugarUnit: BloodSugarUnit | null;
  bloodSugarContext: BloodSugarContext | null;
  weightValue: number | null;
  weightUnit: string | null;
  temperatureValue: number | null;
  temperatureUnit: string | null;
  oxygenSaturation: number | null;
  genericValue: string | null;
  notes: string | null;
  loggedById: string | null;
  loggedByName: string | null;
  displayValue: string;
  classification: VitalClassification | null;
  createdAt: string;
  updatedAt: string;
};

export type VitalsListResponse = {
  items: Vital[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
  summary: {
    flaggedCount: number | null;
  };
};

export type VitalTrendDirection = 'rising' | 'falling' | 'steady' | null;

export type VitalTrendResponse = {
  type: VitalType;
  points: Vital[];
  summary: {
    count: number;
    trendDirection: VitalTrendDirection;
    latestReading: Vital | null;
  };
};

export type VitalQuery = {
  profileId?: string;
  type?: VitalType;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
};

export type VitalTrendQuery = {
  profileId: string;
  type: VitalType;
  from?: string;
  to?: string;
};

export type VitalCreateInput = {
  profileId: string;
  vitalType: VitalType;
  measuredAt: string;
  systolic?: number;
  diastolic?: number;
  heartRate?: number;
  bloodSugarValue?: number;
  bloodSugarUnit?: BloodSugarUnit;
  bloodSugarContext?: BloodSugarContext;
  weightValue?: number;
  weightUnit?: string;
  temperatureValue?: number;
  temperatureUnit?: string;
  oxygenSaturation?: number;
  genericValue?: string;
  notes?: string;
};

export type VitalUpdateInput = Partial<VitalCreateInput>;
