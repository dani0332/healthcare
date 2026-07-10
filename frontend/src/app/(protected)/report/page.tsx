'use client';

import Link from 'next/link';
import { useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'next/navigation';
import { formatDisplayDate, formatDisplayDateTime } from '@/lib/date';
import { profileRoutes } from '@/lib/routes';
import { getVitalTypeLabel } from '@/lib/vitals';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetSymptomsQuery } from '@/store/api/symptomsApi';
import { useGetVitalsQuery } from '@/store/api/vitalsApi';
import { useAppSelector } from '@/store/hooks';
import { selectActiveProfile, selectActiveProfileId } from '@/store/slices/profileSlice';
import type { Vital, VitalType } from '@/types/vitals';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm print:border-[#d8d0c8] print:shadow-none">
      <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">{title}</h2>
      <div className="mt-4">{children}</div>
    </section>
  );
}

const reportVitalSections: Array<{ type: VitalType; label: string; aliases?: VitalType[] }> = [
  { type: 'blood_pressure', label: getVitalTypeLabel('blood_pressure') },
  { type: 'blood_sugar', label: getVitalTypeLabel('blood_sugar') },
  { type: 'weight', label: getVitalTypeLabel('weight') },
  { type: 'spo2', label: getVitalTypeLabel('spo2'), aliases: ['oxygen'] },
  { type: 'temperature', label: getVitalTypeLabel('temperature') },
  { type: 'heart_rate', label: getVitalTypeLabel('heart_rate') },
];

function getVitalsForSection(items: Vital[], section: { type: VitalType; aliases?: VitalType[] }) {
  const types = new Set<VitalType>([section.type, ...(section.aliases ?? [])]);
  return items.filter((vital) => types.has(vital.vitalType));
}

export default function ReportPage() {
  const searchParams = useSearchParams();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const activeProfile = useAppSelector(selectActiveProfile);
  const queryProfileId = searchParams.get('profileId');
  const { data: profiles = [], isLoading: profilesLoading } = useGetProfilesQuery();

  const profileId = useMemo(() => {
    if (queryProfileId && profiles.some((profile) => profile.id === queryProfileId)) return queryProfileId;
    if (activeProfileId && profiles.some((profile) => profile.id === activeProfileId)) return activeProfileId;
    return profiles[0]?.id;
  }, [activeProfileId, profiles, queryProfileId]);

  const profile = profiles.find((item) => item.id === profileId);
  const profileName = profile?.fullName ?? activeProfile?.label ?? 'Care profile';
  const { data: medications = [], isLoading: medicationsLoading } = useGetMedicationsQuery(profileId ? { profileId } : undefined, { skip: !profileId });
  const { data: symptoms = [], isLoading: symptomsLoading } = useGetSymptomsQuery(profileId ? { profileId } : {}, { skip: !profileId });
  const { data: vitals, isLoading: vitalsLoading } = useGetVitalsQuery(profileId ? { profileId, limit: 25 } : undefined, { skip: !profileId });

  const loading = profilesLoading || medicationsLoading || symptomsLoading || vitalsLoading;
  const vitalItems = vitals?.items ?? [];

  if (!profileId && !profilesLoading) {
    return (
      <main className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Health report</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1A2E22]">Create a profile first</h1>
        <p className="mt-3 text-sm text-[#5C6D5F]">Reports are generated from care profile data.</p>
        <Link href={profileRoutes.create} className="mt-5 inline-flex rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white">
          Create care profile
        </Link>
      </main>
    );
  }

  return (
    <main className="space-y-6 print:bg-white">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Welluna health report</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1A2E22]">{profileName}</h1>
            <p className="mt-2 text-sm text-[#5C6D5F]">Generated {formatDisplayDateTime(new Date())}</p>
          </div>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white print:hidden"
          >
            Print / save PDF
          </button>
        </div>
      </section>

      {loading ? (
        <section className="rounded-2xl border border-[#E8E0D8] bg-white p-6 text-sm text-[#5C6D5F]">Loading report data...</section>
      ) : (
        <>
          <Section title="Profile summary">
            <dl className="grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-[#8A9A8D]">Relationship</dt>
                <dd className="font-medium text-[#1A2E22]">{profile?.isSelf ? 'Self' : profile?.relationship ?? 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-[#8A9A8D]">Date of birth</dt>
                <dd className="font-medium text-[#1A2E22]">{formatDisplayDate(profile?.dateOfBirth ?? null)}</dd>
              </div>
              <div>
                <dt className="text-[#8A9A8D]">Primary doctor</dt>
                <dd className="font-medium text-[#1A2E22]">{profile?.primaryCareDoctor ?? 'Not set'}</dd>
              </div>
              <div>
                <dt className="text-[#8A9A8D]">Emergency contact</dt>
                <dd className="font-medium text-[#1A2E22]">{profile?.emergencyContactName ?? 'Not set'}</dd>
              </div>
            </dl>
          </Section>

          <Section title="Medications">
            {medications.length === 0 ? (
              <p className="text-sm text-[#5C6D5F]">No medications recorded.</p>
            ) : (
              <ul className="space-y-3">
                {medications.map((medication) => (
                  <li key={medication.id} className="rounded-xl border border-[#E8E0D8] bg-[#fbf8f4] p-3 text-sm">
                    <p className="font-semibold text-[#1A2E22]">{medication.name}</p>
                    <p className="mt-1 text-[#5C6D5F]">{[medication.dosage, medication.frequency].filter(Boolean).join(' - ') || 'No dosage details'}</p>
                    {medication.notes ? <p className="mt-1 text-[#5C6D5F]">{medication.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section title="Vitals">
            {vitalItems.length === 0 ? (
              <p className="text-sm text-[#5C6D5F]">No vitals recorded.</p>
            ) : (
              <div className="space-y-4 text-sm">
                {reportVitalSections.map((section) => {
                  const sectionVitals = getVitalsForSection(vitalItems, section);

                  return (
                    <section key={section.type} className="rounded-xl border border-[#E8E0D8] bg-[#fbf8f4] p-3 print:break-inside-avoid">
                      <h3 className="font-semibold text-[#1A2E22]">{section.label}</h3>
                      {sectionVitals.length === 0 ? (
                        <p className="mt-2 text-[#8A9A8D]">No readings recorded.</p>
                      ) : (
                        <ul className="mt-2 space-y-2">
                          {sectionVitals.map((vital) => (
                            <li key={vital.id} className="rounded-lg border border-[#E8E0D8] bg-white px-3 py-2">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-semibold text-[#1A2E22]">{vital.displayValue}</span>
                                <span className="text-[#5C6D5F]">{formatDisplayDateTime(vital.measuredAt)}</span>
                              </div>
                              {vital.notes ? <p className="mt-1 text-[#5C6D5F]">{vital.notes}</p> : null}
                            </li>
                          ))}
                        </ul>
                      )}
                    </section>
                  );
                })}
              </div>
            )}
          </Section>

          <Section title="Symptoms">
            {symptoms.length === 0 ? (
              <p className="text-sm text-[#5C6D5F]">No symptoms recorded in the selected window.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {symptoms.map((symptom) => (
                  <li key={symptom.id} className="rounded-xl border border-[#E8E0D8] bg-[#fbf8f4] p-3">
                    <div className="flex flex-wrap justify-between gap-2">
                      <p className="font-semibold text-[#1A2E22]">{symptom.symptom}</p>
                      <p className="text-[#5C6D5F]">Severity {symptom.severity ?? 0}/10</p>
                    </div>
                    <p className="mt-1 text-[#5C6D5F]">{formatDisplayDateTime(symptom.occurredAt)}</p>
                    {symptom.notes ? <p className="mt-1 text-[#5C6D5F]">{symptom.notes}</p> : null}
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <p className="rounded-2xl border border-[#E8B86D]/50 bg-[#FEF7E8] px-4 py-3 text-xs text-[#7a5a20]">
            For reference only. This report is not a medical diagnosis. Share urgent concerns with a licensed clinician or emergency services.
          </p>
        </>
      )}
    </main>
  );
}
