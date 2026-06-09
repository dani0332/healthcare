export type CheckinAppetite = 'poor' | 'fair' | 'good' | 'excellent';
export type CheckinQuality = 'poor' | 'fair' | 'good' | 'excellent';
export type CheckinMood = 'sad' | 'anxious' | 'neutral' | 'calm' | 'happy' | 'content';

export type Checkin = {
  id: string;
  profileId: string;
  profileName: string | null;
  checkinDate: string;
  feelingScore: number | null;
  medicationsTaken: boolean | null;
  appetite: CheckinAppetite | null;
  sleepQuality: CheckinQuality | null;
  mood: CheckinMood | null;
  notes: string | null;
  loggedById: string | null;
  loggedByName: string | null;
};

export type CheckinQuery = {
  profileId?: string;
  from?: string;
  to?: string;
};

export type CheckinUpsertInput = {
  profileId: string;
  checkinDate: string;
  feelingScore?: number;
  medicationsTaken?: boolean;
  appetite?: CheckinAppetite;
  sleepQuality?: CheckinQuality;
  mood?: CheckinMood;
  notes?: string;
};
