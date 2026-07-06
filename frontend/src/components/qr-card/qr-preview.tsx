import { calculateAge, formatQrDate } from '@/lib/qr-card';
import type { QrEmergencyPreferences, QrMedicalDirectiveSnapshot, QrMedicationSnapshot, QrProfileSnapshot, QrVisibility } from '@/types/qr';

type QrPreviewProps = {
  profile: QrProfileSnapshot;
  medications: QrMedicationSnapshot[];
  medicalDirectives?: QrMedicalDirectiveSnapshot[];
  visibility: QrVisibility;
  emergencyPreferences: QrEmergencyPreferences;
};

export function QrPreview({ profile, medications, medicalDirectives = [], visibility, emergencyPreferences }: QrPreviewProps) {
  const age = profile.age ?? calculateAge(profile.date_of_birth);
  const allergies = profile.allergies.filter(Boolean);
  const conditions = profile.medical_conditions.filter(Boolean);

  const primaryEmergencyContact =
    (visibility.show_emergency_contact_name && profile.emergency_contact_name) || (visibility.show_emergency_contact_phone && profile.emergency_contact_phone)
      ? {
          name: visibility.show_emergency_contact_name ? profile.emergency_contact_name : null,
          phone: visibility.show_emergency_contact_phone ? profile.emergency_contact_phone : null,
          relationship: profile.emergency_contact_relationship,
        }
      : null;

  const extraEmergencyContacts = visibility.show_additional_emergency_contacts
    ? emergencyPreferences.emergency_contacts.filter((contact) => contact.name || contact.phone)
    : [];
  const emergencyContacts = [primaryEmergencyContact, ...extraEmergencyContacts].filter(Boolean) as {
    name: string | null;
    phone: string | null;
    relationship: string | null;
  }[];
  const hasEmergencyContact = emergencyContacts.length > 0;
  const hasPreferredHospital =
    visibility.show_preferred_hospital && (emergencyPreferences.preferred_hospital_name || emergencyPreferences.preferred_hospital_location);
  const hasPreferredLanguage = visibility.show_preferred_language && emergencyPreferences.language;

  return (
    <div className="rounded-2xl border-2 border-[#7BAE8A]/40 bg-white p-6 shadow-sm">
      <div className="mb-4 border-b border-[#7BAE8A]/20 pb-4">
        <p className="mb-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Welluna LunaTag™</p>
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">{profile.full_name}</h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {visibility.show_age && age !== null ? (
            <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-0.5 text-sm text-[#5C6D5F]">Age {age}</span>
          ) : null}
          {visibility.show_date_of_birth && profile.date_of_birth ? (
            <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-0.5 text-sm text-[#5C6D5F]">
              DOB: {formatQrDate(profile.date_of_birth)}
            </span>
          ) : null}
          {visibility.show_blood_type && profile.blood_type ? (
            <span className="rounded-full border border-[#F2A97E]/45 bg-[#FDF0E8] px-3 py-0.5 text-sm font-semibold text-[#b85a2c]">{profile.blood_type}</span>
          ) : null}
          {visibility.show_preferred_language && emergencyPreferences.language ? (
            <span className="rounded-full border border-[#7BAE8A]/30 bg-[#EBF4EE] px-3 py-0.5 text-sm text-[#2d5c3d]">
              Language: {emergencyPreferences.language}
            </span>
          ) : null}
        </div>
      </div>

      <div className="space-y-4">
        {visibility.show_medical_conditions && conditions.length > 0 ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Medical Conditions</p>
            <div className="flex flex-wrap gap-1.5">
              {conditions.map((condition) => (
                <span key={condition} className="rounded-full border border-[#7BAE8A]/30 bg-[#EBF4EE] px-2.5 py-0.5 text-sm text-[#2d5c3d]">
                  {condition}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {visibility.show_allergies ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Allergies</p>
            {allergies.length === 0 ? (
              <p className="text-sm text-[#8A9A8D]">No allergies listed</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {allergies.map((allergy) => (
                  <span key={allergy} className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-2.5 py-0.5 text-sm text-[#9b4336]">
                    {allergy}
                  </span>
                ))}
              </div>
            )}
          </div>
        ) : null}

        {visibility.show_medications ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Active Medications</p>
            {medications.length === 0 ? (
              <p className="text-sm text-[#8A9A8D]">No active medications</p>
            ) : (
              <ul className="space-y-2">
                {medications.map((medication) => (
                  <li
                    key={`${medication.name}-${medication.dosage ?? ''}-${medication.frequency ?? ''}`}
                    className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm"
                  >
                    <p className="font-semibold text-[#1A2E22]">{medication.name}</p>
                    <p className="text-[#5C6D5F]">
                      {medication.dosage || 'Dosage not listed'} · {medication.frequency || 'Frequency not listed'}
                    </p>
                    {visibility.show_prescribing_doctors && medication.prescribing_doctor ? (
                      <p className="text-[#8A9A8D]">Prescriber: {medication.prescribing_doctor}</p>
                    ) : null}
                    {visibility.show_pharmacy && medication.pharmacy ? <p className="text-[#8A9A8D]">Pharmacy: {medication.pharmacy}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : null}

        {hasEmergencyContact ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Emergency Contacts</p>
            <div className="space-y-2">
              {emergencyContacts.map((contact, index) => (
                <div key={`${contact.name ?? 'contact'}-${contact.phone ?? index}`} className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
                  {contact.name ? (
                    <p className="font-semibold text-[#1A2E22]">
                      {contact.name}
                      {contact.relationship ? ` (${contact.relationship})` : ''}
                    </p>
                  ) : null}
                  {contact.phone ? <p className="text-[#5C6D5F]">{contact.phone}</p> : null}
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {visibility.show_medical_directives ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Medical Directive</p>
            <div className="space-y-2">
              {medicalDirectives.map((directive) => (
                <div key={directive.category} className="flex items-center justify-between gap-3 rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
                  <p className="font-semibold text-[#1A2E22]">{directive.label}</p>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      directive.available ? 'bg-[#EBF4EE] text-[#3B6B4E]' : 'bg-white text-[#8A9A8D]'
                    }`}
                  >
                    {directive.available ? 'Available' : 'Not Available'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : null}

        {hasPreferredHospital ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Preferred Hospital</p>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
              {emergencyPreferences.preferred_hospital_name ? (
                <p className="font-semibold text-[#1A2E22]">{emergencyPreferences.preferred_hospital_name}</p>
              ) : null}
              {emergencyPreferences.preferred_hospital_location ? (
                <p className="text-[#5C6D5F]">{emergencyPreferences.preferred_hospital_location}</p>
              ) : null}
            </div>
          </div>
        ) : null}

        {hasPreferredLanguage ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Preferred Language</p>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
              <p className="font-semibold text-[#1A2E22]">{emergencyPreferences.language}</p>
            </div>
          </div>
        ) : null}

        {visibility.show_primary_care_doctor && profile.primary_care_doctor ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Primary Care Doctor</p>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
              <p className="font-semibold text-[#1A2E22]">{profile.primary_care_doctor}</p>
              {profile.primary_care_doctor_phone ? <p className="text-[#5C6D5F]">{profile.primary_care_doctor_phone}</p> : null}
            </div>
          </div>
        ) : null}

        {visibility.show_insurance && profile.insurance_provider ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Insurance</p>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
              <p className="font-semibold text-[#1A2E22]">{profile.insurance_provider}</p>
              {profile.insurance_policy_number ? <p className="text-[#5C6D5F]">Policy: {profile.insurance_policy_number}</p> : null}
            </div>
          </div>
        ) : null}

        {visibility.show_pinned_notes && profile.pinned_notes ? (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C]">Notes</p>
            <p className="rounded-xl border border-[#E8B86D]/40 bg-[#FEF7E8] px-3 py-2 text-sm text-[#5C6D5F]">{profile.pinned_notes}</p>
          </div>
        ) : null}

        {!visibility.show_medical_conditions &&
        !visibility.show_allergies &&
        !visibility.show_medications &&
        !visibility.show_medical_directives &&
        !hasEmergencyContact &&
        !hasPreferredHospital &&
        !hasPreferredLanguage &&
        !visibility.show_primary_care_doctor &&
        !visibility.show_insurance &&
        !visibility.show_pinned_notes ? (
          <p className="py-4 text-center text-sm text-[#8A9A8D]">No fields are currently enabled. Use the visibility controls below to show information.</p>
        ) : null}
      </div>

      <div className="mt-4 border-t border-[#E8E0D8] pt-3">
        <p className="text-center text-xs text-[#8A9A8D]">For emergencies call 911 · Powered by Welluna</p>
      </div>
    </div>
  );
}
