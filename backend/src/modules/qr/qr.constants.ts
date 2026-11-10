/**
 * What a LunaTag shows before anybody changes it.
 *
 * The tag is read by somebody standing over a person who cannot answer questions, so the
 * default is what a responder needs: conditions, allergies, medications, who to call.
 *
 * Pinned notes, preferred hospital and whether a directive exists were all off, which made
 * them invisible on every tag unless the owner went looking for three toggles they had no
 * reason to know about -- so a profile with "hard of hearing on the left" pinned to it
 * showed nothing. They are emergency information; they default on, and the owner can still
 * turn any of them off.
 *
 * The directive flag publishes availability only -- "Medical Directive: on file" -- never
 * the document, which stays behind the Document Vault's signed links.
 */
export const QR_VISIBILITY_DEFAULTS = {
  showAge: true,
  showDateOfBirth: false,
  showBloodType: true,
  showMedicalConditions: true,
  showAllergies: true,
  showMedications: true,
  showMedicalDirectives: true,
  showPrescribingDoctors: false,
  showPharmacy: false,
  showEmergencyContactName: true,
  showEmergencyContactPhone: true,
  showPrimaryCareDoctor: false,
  showInsurance: false,
  showPinnedNotes: true,
  showPreferredHospital: true,
  showPreferredLanguage: false,
  // A second and third emergency number are emergency information too. Each contact also
  // carries its own showOnTag flag, so one can be hidden without hiding the others.
  showAdditionalEmergencyContacts: true,
} as const;

export const QR_VISIBLE_FIELDS = [
  'showAge',
  'showDateOfBirth',
  'showBloodType',
  'showMedicalConditions',
  'showAllergies',
  'showMedications',
  'showMedicalDirectives',
  'showPrescribingDoctors',
  'showPharmacy',
  'showEmergencyContactName',
  'showEmergencyContactPhone',
  'showPrimaryCareDoctor',
  'showInsurance',
  'showPinnedNotes',
  'showPreferredHospital',
  'showPreferredLanguage',
  'showAdditionalEmergencyContacts',
] as const;

export type QrVisibilityField = (typeof QR_VISIBLE_FIELDS)[number];
