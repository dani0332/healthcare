import { BloodType, DocumentCategory } from '../shared/enums/domain.enums';
import {
  mapPublicQrEmergencyPreferences,
  mapPublicQrMedicationSnapshot,
  mapPublicQrProfileSnapshot,
  mapQrMedicalDirectives,
  mapQrVisibility,
} from './qr.mapper';

describe('QR mapping', () => {
  it('maps QR visibility booleans into API response keys', () => {
    expect(
      mapQrVisibility({
        showAge: true,
        showDateOfBirth: false,
        showBloodType: true,
        showMedicalConditions: true,
        showAllergies: true,
        showMedications: true,
        showMedicalDirectives: false,
        showPrescribingDoctors: false,
        showPharmacy: false,
        showEmergencyContactName: true,
        showEmergencyContactPhone: true,
        showPrimaryCareDoctor: false,
        showInsurance: false,
        showPinnedNotes: false,
        showPreferredHospital: false,
        showPreferredLanguage: false,
        showAdditionalEmergencyContacts: false,
      } as never),
    ).toEqual({
      show_age: true,
      show_date_of_birth: false,
      show_blood_type: true,
      show_medical_conditions: true,
      show_allergies: true,
      show_medications: true,
      show_medical_directives: false,
      show_prescribing_doctors: false,
      show_pharmacy: false,
      show_emergency_contact_name: true,
      show_emergency_contact_phone: true,
      show_primary_care_doctor: false,
      show_insurance: false,
      show_pinned_notes: false,
      show_preferred_hospital: false,
      show_preferred_language: false,
      show_additional_emergency_contacts: false,
    });
  });

  it('hides public QR profile fields when toggles are off', () => {
    const snapshot = mapPublicQrProfileSnapshot(
      {
        fullName: 'Alice Ewing',
        dateOfBirth: '1970-01-01',
        bloodType: BloodType.A_POSITIVE,
        medicalConditions: ['Diabetes'],
        allergies: ['Penicillin'],
        emergencyContactName: 'Abdul',
        emergencyContactPhone: '555-0100',
        emergencyContactRelationship: 'Son',
        primaryCareDoctor: 'Dr. Todd',
        primaryCareDoctorPhone: '555-0200',
        insuranceProvider: 'Welluna Health',
        insurancePolicyNumber: 'POL-123',
        pinnedNotes: 'Use side entrance',
      } as never,
      {
        showAge: false,
        showDateOfBirth: false,
        showBloodType: false,
        showMedicalConditions: false,
        showAllergies: false,
        showEmergencyContactName: false,
        showEmergencyContactPhone: false,
        showPrimaryCareDoctor: false,
        showInsurance: false,
        showPinnedNotes: false,
      } as never,
    );

    expect(snapshot).toEqual({
      full_name: 'Alice Ewing',
      // Neither is ever on the public card, whatever the toggles say. The emergency link is
      // a bearer credential, and a photograph of the care recipient is not something to put
      // behind it uninvited.
      photo_url: null,
      gender: null,
      age: null,
      date_of_birth: null,
      blood_type: null,
      medical_conditions: [],
      allergies: [],
      emergency_contact_name: null,
      emergency_contact_phone: null,
      emergency_contact_relationship: null,
      primary_care_doctor: null,
      primary_care_doctor_phone: null,
      insurance_provider: null,
      insurance_policy_number: null,
      pinned_notes: null,
    });
  });

  it('shows only enabled public QR emergency preferences', () => {
    const preferences = mapPublicQrEmergencyPreferences(
      {
        preferredHospitalName: 'Northside Medical',
        preferredHospitalLocation: 'Austin, TX',
        preferredLanguage: 'English',
        additionalEmergencyContacts: [{ name: 'Tammy', phone: '555-0101', relationship: 'Daughter' }],
      } as never,
      {
        showPreferredHospital: true,
        showPreferredLanguage: false,
        showAdditionalEmergencyContacts: true,
      } as never,
    );

    expect(preferences).toEqual({
      preferred_hospital_name: 'Northside Medical',
      preferred_hospital_location: 'Austin, TX',
      language: null,
      // A contact stored before the per-contact flag existed carries no `showOnTag`, and
      // absent has to mean visible, or every tag in the database would lose its extras.
      emergency_contacts: [{ name: 'Tammy', phone: '555-0101', relationship: 'Daughter', show_on_tag: true }],
    });
  });

  it('leaves a contact off the public tag when its own switch is off', () => {
    const preferences = mapPublicQrEmergencyPreferences(
      {
        preferredHospitalName: null,
        preferredHospitalLocation: null,
        preferredLanguage: null,
        additionalEmergencyContacts: [
          { name: 'Tammy', phone: '555-0101', relationship: 'Daughter', showOnTag: false },
          { name: 'Raj', phone: '555-0202', relationship: 'Son', showOnTag: true },
        ],
      } as never,
      { showPreferredHospital: false, showPreferredLanguage: false, showAdditionalEmergencyContacts: true } as never,
    );

    expect(preferences.emergency_contacts).toEqual([
      { name: 'Raj', phone: '555-0202', relationship: 'Son', show_on_tag: true },
    ]);
  });

  it('hides prescribing doctor and pharmacy from public medications unless toggled on', () => {
    expect(
      mapPublicQrMedicationSnapshot(
        {
          name: 'Lisinopril',
          dosage: '10 mg',
          frequency: 'Once daily',
          prescribingDoctor: 'Dr. Todd',
          pharmacy: 'Welluna Pharmacy',
        } as never,
        {
          showPrescribingDoctors: false,
          showPharmacy: true,
        } as never,
      ),
    ).toEqual({
      name: 'Lisinopril',
      dosage: '10 mg',
      frequency: 'Once daily',
      prescribing_doctor: null,
      pharmacy: 'Welluna Pharmacy',
    });
  });

  it('reports availability for each medical directive category', () => {
    expect(mapQrMedicalDirectives(new Set([DocumentCategory.DNR, DocumentCategory.POLST_MOLST]))).toEqual([
      { category: DocumentCategory.ADVANCED_DIRECTIVE, label: 'Advanced Directive', available: false },
      { category: DocumentCategory.DNR, label: 'Do-Not-Resuscitate (DNR)', available: true },
      { category: DocumentCategory.HEALTHCARE_POA, label: 'Healthcare Power of Attorney (POA)', available: false },
      {
        category: DocumentCategory.POLST_MOLST,
        label: 'Orders for Life-Sustaining Treatment (POLST/MOLST)',
        available: true,
      },
    ]);
  });
});
