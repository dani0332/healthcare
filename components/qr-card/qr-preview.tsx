import { type QrVisibility } from '@/lib/qr-visibility-utils'

type Medication = {
  name: string
  dosage: string | null
  frequency: string | null
  prescribing_doctor?: string | null
  pharmacy?: string | null
}

type Props = {
  profile: {
    full_name: string
    date_of_birth: string | null
    blood_type: string | null
    medical_conditions: string[] | null
    allergies: string[] | null
    emergency_contact_name: string | null
    emergency_contact_phone: string | null
    emergency_contact_relationship: string | null
    primary_care_doctor: string | null
    primary_care_doctor_phone: string | null
    insurance_provider: string | null
    insurance_policy_number: string | null
    pinned_notes: string | null
  }
  medications: Medication[]
  visibility: QrVisibility
}

function calcAge(dob: string | null): number | null {
  if (!dob) return null
  const d = new Date(dob)
  if (isNaN(d.getTime())) return null
  const today = new Date()
  let age = today.getFullYear() - d.getFullYear()
  const m = today.getMonth() - d.getMonth()
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) age--
  return age
}

function formatDate(value: string | null): string | null {
  if (!value) return null
  const d = new Date(value + 'T12:00:00')
  if (isNaN(d.getTime())) return value
  return d.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })
}

export function QrPreview({ profile, medications, visibility }: Props) {
  const age = calcAge(profile.date_of_birth)
  const allergies = profile.allergies?.filter(Boolean) ?? []
  const conditions = profile.medical_conditions?.filter(Boolean) ?? []

  const hasEmergencyContact =
    (visibility.show_emergency_contact_name && profile.emergency_contact_name) ||
    (visibility.show_emergency_contact_phone && profile.emergency_contact_phone)

  return (
    <div className="rounded-2xl border-2 border-[#7BAE8A]/40 bg-white p-6 shadow-sm">
      {/* Header */}
      <div className="border-b border-[#7BAE8A]/20 pb-4 mb-4">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A] mb-1">
          KinCare Emergency Card
        </p>
        <h2 className="font-display text-2xl font-medium text-[#1A2E22]">
          {profile.full_name}
        </h2>
        <div className="mt-2 flex flex-wrap gap-2">
          {visibility.show_age && age !== null && (
            <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-0.5 text-sm text-[#5C6D5F]">
              Age {age}
            </span>
          )}
          {visibility.show_date_of_birth && profile.date_of_birth && (
            <span className="rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-0.5 text-sm text-[#5C6D5F]">
              DOB: {formatDate(profile.date_of_birth)}
            </span>
          )}
          {visibility.show_blood_type && profile.blood_type && (
            <span className="rounded-full border border-[#F2A97E]/45 bg-[#FDF0E8] px-3 py-0.5 text-sm font-semibold text-[#b85a2c]">
              {profile.blood_type}
            </span>
          )}
        </div>
      </div>

      <div className="space-y-4">
        {/* Medical conditions */}
        {visibility.show_medical_conditions && conditions.length > 0 && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C] mb-2">
              Medical Conditions
            </p>
            <div className="flex flex-wrap gap-1.5">
              {conditions.map((c) => (
                <span key={c} className="rounded-full border border-[#7BAE8A]/30 bg-[#EBF4EE] px-2.5 py-0.5 text-sm text-[#2d5c3d]">
                  {c}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Allergies */}
        {visibility.show_allergies && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C] mb-2">
              Allergies
            </p>
            {allergies.length === 0 ? (
              <p className="text-sm text-[#8A9A8D]">No allergies listed</p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {allergies.map((a) => (
                  <span key={a} className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-2.5 py-0.5 text-sm text-[#9b4336]">
                    {a}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Medications */}
        {visibility.show_medications && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C] mb-2">
              Active Medications
            </p>
            {medications.length === 0 ? (
              <p className="text-sm text-[#8A9A8D]">No active medications</p>
            ) : (
              <ul className="space-y-2">
                {medications.map((med, i) => (
                  <li key={i} className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
                    <p className="font-semibold text-[#1A2E22]">{med.name}</p>
                    <p className="text-[#5C6D5F]">
                      {med.dosage || 'Dosage not listed'} · {med.frequency || 'Frequency not listed'}
                    </p>
                    {visibility.show_prescribing_doctors && med.prescribing_doctor && (
                      <p className="text-[#8A9A8D]">Prescriber: {med.prescribing_doctor}</p>
                    )}
                    {visibility.show_pharmacy && med.pharmacy && (
                      <p className="text-[#8A9A8D]">Pharmacy: {med.pharmacy}</p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Emergency contact */}
        {hasEmergencyContact && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C] mb-2">
              Emergency Contact
            </p>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
              {visibility.show_emergency_contact_name && profile.emergency_contact_name && (
                <p className="font-semibold text-[#1A2E22]">
                  {profile.emergency_contact_name}
                  {profile.emergency_contact_relationship
                    ? ` (${profile.emergency_contact_relationship})`
                    : ''}
                </p>
              )}
              {visibility.show_emergency_contact_phone && profile.emergency_contact_phone && (
                <p className="text-[#5C6D5F]">{profile.emergency_contact_phone}</p>
              )}
            </div>
          </div>
        )}

        {/* Primary care doctor */}
        {visibility.show_primary_care_doctor && profile.primary_care_doctor && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C] mb-2">
              Primary Care Doctor
            </p>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
              <p className="font-semibold text-[#1A2E22]">{profile.primary_care_doctor}</p>
              {profile.primary_care_doctor_phone && (
                <p className="text-[#5C6D5F]">{profile.primary_care_doctor_phone}</p>
              )}
            </div>
          </div>
        )}

        {/* Insurance */}
        {visibility.show_insurance && profile.insurance_provider && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C] mb-2">
              Insurance
            </p>
            <div className="rounded-xl border border-[#E8E0D8] bg-[#F3EEE8] px-3 py-2 text-sm">
              <p className="font-semibold text-[#1A2E22]">{profile.insurance_provider}</p>
              {profile.insurance_policy_number && (
                <p className="text-[#5C6D5F]">Policy: {profile.insurance_policy_number}</p>
              )}
            </div>
          </div>
        )}

        {/* Pinned notes */}
        {visibility.show_pinned_notes && profile.pinned_notes && (
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.15em] text-[#4A7A5C] mb-2">
              Notes
            </p>
            <p className="rounded-xl border border-[#E8B86D]/40 bg-[#FEF7E8] px-3 py-2 text-sm text-[#5C6D5F]">
              {profile.pinned_notes}
            </p>
          </div>
        )}

        {/* Empty state */}
        {!visibility.show_medical_conditions &&
          !visibility.show_allergies &&
          !visibility.show_medications &&
          !hasEmergencyContact &&
          !visibility.show_primary_care_doctor &&
          !visibility.show_insurance &&
          !visibility.show_pinned_notes && (
          <p className="text-sm text-[#8A9A8D] text-center py-4">
            No fields are currently enabled. Use the visibility controls below to show information.
          </p>
        )}
      </div>

      <div className="mt-4 border-t border-[#E8E0D8] pt-3">
        <p className="text-xs text-[#8A9A8D] text-center">
          For emergencies call 911 · Powered by KinCare
        </p>
      </div>
    </div>
  )
}
