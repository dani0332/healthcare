'use client'

import { useState } from 'react'
import { type QrVisibility } from '@/lib/qr-visibility-utils'
import { QrVisibilityControls } from '@/components/qr-card/qr-visibility-controls'
import { QrPreview } from '@/components/qr-card/qr-preview'

type Medication = {
  name: string
  dosage: string | null
  frequency: string | null
  prescribing_doctor: string | null
  pharmacy: string | null
}

type Profile = {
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

type Props = {
  profileId: string
  initialVisibility: QrVisibility
  profile: Profile
  medications: Medication[]
}

export function QrCardVisibilityWrapper({
  profileId,
  initialVisibility,
  profile,
  medications,
}: Props) {
  const [visibility, setVisibility] = useState<QrVisibility>(initialVisibility)

  return (
    <div className="space-y-6">
      {/* Live preview */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#8A9A8D]">
            Preview
          </p>
          <span className="rounded-full border border-[#7BAE8A]/40 bg-[#EBF4EE] px-2.5 py-0.5 text-xs font-medium text-[#2d5c3d]">
            Updates as you toggle
          </span>
        </div>
        <QrPreview
          profile={profile}
          medications={medications}
          visibility={visibility}
        />
      </div>

      {/* Visibility controls — passes setVisibility so preview stays in sync */}
      <QrVisibilityControls
        profileId={profileId}
        initialVisibility={initialVisibility}
        onVisibilityChange={setVisibility}
      />
    </div>
  )
}
