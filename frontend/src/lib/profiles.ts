import type { BloodType, CareProfile, CareProfileGender, CareProfileRelationship, CareSituation } from '@/types/profiles';

export const profileRelationshipLabels: Record<CareProfileRelationship, string> = {
  parent: 'Parent',
  spouse: 'Spouse',
  sibling: 'Sibling',
  child: 'Child',
  friend: 'Friend',
  other: 'Other',
  self: 'Self',
};

export const profileGenderLabels: Record<CareProfileGender, string> = {
  male: 'Male',
  female: 'Female',
  'non-binary': 'Non-binary',
  prefer_not_to_say: 'Prefer not to say',
};

export const bloodTypeLabels: Record<BloodType, string> = {
  'A+': 'A+',
  'A-': 'A-',
  'B+': 'B+',
  'B-': 'B-',
  'AB+': 'AB+',
  'AB-': 'AB-',
  'O+': 'O+',
  'O-': 'O-',
  unknown: 'Unknown',
};

export const careSituationLabels: Record<CareSituation, string> = {
  independent: 'Independent',
  family: 'Family care',
  professional: 'Professional care',
  facility: 'Facility care',
};

export const profileRelationshipOptions = Object.entries(profileRelationshipLabels).map(([value, label]) => ({
  value: value as CareProfileRelationship,
  label,
}));

export const profileGenderOptions = Object.entries(profileGenderLabels).map(([value, label]) => ({
  value: value as CareProfileGender,
  label,
}));

export const bloodTypeOptions = Object.entries(bloodTypeLabels).map(([value, label]) => ({
  value: value as BloodType,
  label,
}));

export const careSituationOptions = Object.entries(careSituationLabels).map(([value, label]) => ({
  value: value as CareSituation,
  label,
}));

export function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]!}${parts[1]![0]!}`.toUpperCase();
  if (parts[0]?.length) return parts[0]!.slice(0, 2).toUpperCase();
  return '?';
}

export function calcAge(dob: string | null) {
  if (!dob?.trim()) return null;
  const birth = new Date(`${dob}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const monthDelta = today.getMonth() - birth.getMonth();
  if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export function formatProfileSubtitle(profile: Pick<CareProfile, 'dateOfBirth' | 'relationship' | 'isSelf'>) {
  const age = calcAge(profile.dateOfBirth);
  const relationship = profile.isSelf ? 'Self' : profileRelationshipLabels[profile.relationship] ?? 'Care profile';
  if (age == null) return relationship;
  return `${relationship} · ${age} yrs`;
}

export function formatDateLong(value: string | null) {
  if (!value) return '—';
  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return value;
  return parsed.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function normalizeTags(values: string[]) {
  return Array.from(
    new Set(
      values
        .map((value) => value.trim())
        .filter((value) => value.length > 0),
    ),
  );
}
