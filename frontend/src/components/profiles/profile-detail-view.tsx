'use client';

import Link from 'next/link';
import { appointmentRoutes, billRoutes, careFeedRoutes, circleRoutes, documentRoutes, medicationRoutes, profileRoutes, qrRoutes } from '@/lib/routes';
import { formatBillDate, getBillBucket } from '@/lib/bills';
import { formatDisplayDate, formatDisplayDateTime } from '@/lib/date';
import { bloodTypeLabels, careSituationLabels, formatDateLong, formatProfileSubtitle, initialsFromName, profileGenderLabels } from '@/lib/profiles';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetBillsQuery } from '@/store/api/billsApi';
import { useGetCareFeedQuery } from '@/store/api/careFeedApi';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import { useGetDocumentsQuery } from '@/store/api/documentsApi';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import type { CareProfile } from '@/types/profiles';
import type { DocumentCategory } from '@/types/documents';
import { ProfileAvatarPlaceholder } from './profile-avatar-placeholder';

type Props = {
  profile: CareProfile;
};

function InfoPill({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
      <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">{label}</p>
      <p className="mt-2 text-base font-semibold text-[#1a2e22]">{value}</p>
    </div>
  );
}

function formatRelative(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return formatDisplayDateTime(value);
  }

  const diffMs = Date.now() - date.getTime();
  const diffMinutes = Math.floor(diffMs / 60000);
  if (diffMinutes < 1) return 'Just now';
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return formatDisplayDate(value);
}

function formatMonthDay(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { day: '--', month: '--' };
  }

  return {
    day: date.toLocaleDateString(undefined, { day: '2-digit' }),
    month: date.toLocaleDateString(undefined, { month: 'short' }).toUpperCase(),
  };
}

function documentCategoryLabel(category: DocumentCategory) {
  if (category === 'insurance') return 'Insurance';
  if (category === 'prescription') return 'Prescriptions';
  if (category === 'legal') return 'Legal';
  return 'Other';
}

export function ProfileDetailView({ profile }: Props) {
  const subtitle = formatProfileSubtitle(profile);
  const profileId = profile.id;
  const { data: medications } = useGetMedicationsQuery({ profileId, isActive: true });
  const { data: appointments } = useGetAppointmentsQuery({ profileId });
  const { data: careFeed } = useGetCareFeedQuery(profileId);
  const { data: circleMembers } = useGetCircleMembersQuery(profileId);
  const { data: documents } = useGetDocumentsQuery(profileId);
  const { data: bills } = useGetBillsQuery({ profileId });

  const activeMedications = (medications ?? []).filter((medication) => medication.isActive);
  const upcomingAppointments = (appointments ?? [])
    .filter((appointment) => new Date(appointment.appointmentDate).getTime() >= Date.now())
    .sort((left, right) => new Date(left.appointmentDate).getTime() - new Date(right.appointmentDate).getTime())
    .slice(0, 3);
  const notePreview = (careFeed?.notes ?? []).filter((note) => !note.isDeleted).slice(0, 3);
  const documentCounts = (documents ?? []).reduce(
    (acc, document) => {
      const label = documentCategoryLabel(document.category);
      acc[label] = (acc[label] ?? 0) + 1;
      return acc;
    },
    { Insurance: 0, Prescriptions: 0, Legal: 0, Other: 0 } as Record<string, number>,
  );
  const now = new Date();
  const billCounts = (bills ?? []).reduce(
    (acc, bill) => {
      const bucket = getBillBucket(bill, now);
      if (bucket === 'overdue') acc.overdue += 1;
      if (bucket === 'dueSoon') acc.dueSoon += 1;
      return acc;
    },
    { overdue: 0, dueSoon: 0 },
  );

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="flex min-w-0 flex-1 items-start gap-4">
            <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-[1.35rem] bg-[#ebf4ee] text-3xl font-semibold text-[#4a7a5c]">
              {profile.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photoUrl} alt={profile.fullName} className="h-full w-full object-cover" />
              ) : (
                <ProfileAvatarPlaceholder />
              )}
            </div>

            <div className="min-w-0">
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Profile overview</p>
              <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
                {profile.fullName}
              </h1>
              <p className="mt-2 text-sm text-[#5c6d5f]">{subtitle}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="rounded-full bg-[#ebf4ee] px-2.5 py-1 text-xs font-semibold text-[#4a7a5c]">
                  {profile.isSelf ? 'Self' : 'Care profile'}
                </span>
                <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                  {bloodTypeLabels[profile.bloodType]}
                </span>
                <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                  {careSituationLabels[profile.careSituation]}
                </span>
                <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                  {profileGenderLabels[profile.gender]}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <Link
              href={profileRoutes.edit(profile.id)}
              className="rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Edit profile
            </Link>
            <Link
              href={profileRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Back to profiles
            </Link>
            <Link
              href={`${qrRoutes.list}?profileId=${encodeURIComponent(profile.id)}`}
              className="rounded-full border border-[#7BAE8A]/45 bg-white px-4 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]"
            >
              QR Card
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Link href={`${medicationRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 transition hover:-translate-y-px">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#F2A97E]">Medications</p>
          <p className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">{activeMedications.length}</p>
        </Link>
        <Link href={`${appointmentRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 transition hover:-translate-y-px">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#7BAE8A]">Appointments</p>
          <p className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">{upcomingAppointments.length}</p>
        </Link>
        <Link href={`${documentRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 transition hover:-translate-y-px">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#E8B86D]">Documents</p>
          <p className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">{documents?.length ?? 0}</p>
        </Link>
        <Link href={`${circleRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 transition hover:-translate-y-px">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#A89CC8]">Care Circle</p>
          <p className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">{circleMembers?.length ?? 0}</p>
        </Link>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Health summary</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Medical conditions</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.medicalConditions.length > 0 ? (
                  profile.medicalConditions.map((item) => (
                    <span key={item} className="rounded-full bg-[#ebf4ee] px-3 py-1 text-xs font-semibold text-[#4a7a5c]">
                      {item}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[#5c6d5f]">None recorded</span>
                )}
              </div>
            </div>

            <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Allergies</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {profile.allergies.length > 0 ? (
                  profile.allergies.map((item) => (
                    <span key={item} className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-semibold text-[#9b4336]">
                      {item}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[#5c6d5f]">None recorded</span>
                )}
              </div>
            </div>
          </div>

          {profile.notes?.trim() ? (
            <div className="mt-4 rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Notes</p>
              <p className="mt-2 text-sm leading-7 text-[#5c6d5f]">{profile.notes}</p>
            </div>
          ) : null}

          {profile.pinnedNotes?.trim() ? (
            <div className="mt-4 rounded-[1.35rem] border border-[#7BAE8A]/25 bg-[#EBF4EE] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#4A7A5C]">Pinned notes</p>
              <p className="mt-2 text-sm leading-7 text-[#1a2e22]">{profile.pinnedNotes}</p>
            </div>
          ) : null}
        </article>

        <aside className="space-y-4">
          <InfoPill label="Date of birth" value={formatDateLong(profile.dateOfBirth)} />
          <InfoPill label="ZIP code" value={profile.zipCode ?? 'Not set'} />
          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Emergency details</p>
            <div className="mt-4 space-y-3 text-sm leading-6 text-[#5c6d5f]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Contact name</p>
                <p className="mt-1">{profile.emergencyContactName ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Contact phone</p>
                <p className="mt-1">{profile.emergencyContactPhone ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Relationship</p>
                <p className="mt-1">{profile.emergencyContactRelationship ?? 'Not set'}</p>
              </div>
              {profile.additionalEmergencyContacts.length > 0 ? (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Additional contacts</p>
                  <div className="mt-2 space-y-2">
                    {profile.additionalEmergencyContacts.map((contact, index) => (
                      <div key={`${contact.name}-${contact.phone}-${index}`} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-3 py-2">
                        <p className="font-medium text-[#1A2E22]">{contact.name}</p>
                        <p>{contact.phone}</p>
                        {contact.relationship ? <p className="text-xs text-[#8A9A8D]">{contact.relationship}</p> : null}
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Preferred hospital</p>
                <p className="mt-1">{profile.preferredHospitalName ?? 'Not set'}</p>
                {profile.preferredHospitalLocation ? <p className="text-xs text-[#8A9A8D]">{profile.preferredHospitalLocation}</p> : null}
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Preferred language</p>
                <p className="mt-1">{profile.preferredLanguage ?? 'Not set'}</p>
              </div>
            </div>
          </article>

          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-[#fdfaf7] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Medical access</p>
            <div className="mt-4 space-y-3 text-sm leading-6 text-[#5c6d5f]">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Primary care doctor</p>
                <p className="mt-1">{profile.primaryCareDoctor ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Doctor phone</p>
                <p className="mt-1">{profile.primaryCareDoctorPhone ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Insurance</p>
                <p className="mt-1">{profile.insuranceProvider ?? 'Not set'}</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Policy number</p>
                <p className="mt-1">{profile.insurancePolicyNumber ?? 'Not set'}</p>
              </div>
            </div>
          </article>

          <article className="rounded-[1.75rem] border border-[#7BAE8A]/20 bg-[#EBF4EE] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">HIPAA-aligned access</p>
            <p className="mt-3 text-sm leading-7 text-[#1a2e22]">
              This profile is only visible to signed-in members of your account. Photos can be added whenever uploads are available.
            </p>
          </article>
        </aside>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Current Medications</h2>
            <Link href={`${medicationRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {activeMedications.length === 0 ? (
              <p className="text-sm text-[#5C6D5F]">No active medications recorded.</p>
            ) : (
              activeMedications.slice(0, 4).map((medication) => (
                <div key={medication.id} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                  <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">{medication.name}</p>
                  <p className="mt-1 text-sm text-[#5C6D5F]">
                    {[medication.dosage, medication.frequency].filter(Boolean).join(' · ') || 'Dosage not set'}
                  </p>
                  {medication.prescribingDoctor ? <p className="mt-1 text-xs text-[#8A9A8D]">Prescriber: {medication.prescribingDoctor}</p> : null}
                  {medication.refillDate ? (
                    <span className="mt-2 inline-flex rounded-full border border-[#F2A97E]/45 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold text-[#8b4a24]">
                      Refill {formatDisplayDate(medication.refillDate)}
                    </span>
                  ) : null}
                </div>
              ))
            )}
          </div>
          <Link href={`${medicationRoutes.create}?profileId=${encodeURIComponent(profileId)}`} className="mt-4 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]">
            Add medication
          </Link>
        </article>

        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Upcoming Appointments</h2>
            <Link href={`${appointmentRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {upcomingAppointments.length === 0 ? (
              <p className="text-sm text-[#5C6D5F]">No upcoming appointments.</p>
            ) : (
              upcomingAppointments.map((appointment) => {
                const monthDay = formatMonthDay(appointment.appointmentDate);
                return (
                  <div key={appointment.id} className="flex gap-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                    <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-[#1A2E22]">
                      <span className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl leading-none">{monthDay.day}</span>
                      <span className="text-[10px] font-semibold tracking-wide text-[#7BAE8A]">{monthDay.month}</span>
                    </div>
                    <div>
                      <p className="font-medium text-[#1A2E22]">{appointment.title}</p>
                      <p className="mt-0.5 text-sm text-[#5C6D5F]">{appointment.doctorName || 'Doctor not set'}</p>
                      {appointment.location ? <p className="mt-1 text-xs text-[#8A9A8D]">{appointment.location}</p> : null}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <Link href={`${appointmentRoutes.create}?profileId=${encodeURIComponent(profileId)}`} className="mt-4 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]">
            Add appointment
          </Link>
        </article>
      </section>

      <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Recent Notes</h2>
            <Link href={`${careFeedRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {notePreview.length === 0 ? (
              <p className="text-sm text-[#5C6D5F]">No notes yet for this profile.</p>
            ) : (
              notePreview.map((note) => (
                <div key={note.id} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
                      {initialsFromName(note.authorName || 'Someone')}
                    </div>
                    <div>
                      <p className="text-sm font-medium text-[#1A2E22]">{note.authorName || 'Someone'}</p>
                      <p className="text-xs text-[#8A9A8D]">{formatRelative(note.createdAt)}</p>
                      <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">{note.content.length > 120 ? `${note.content.slice(0, 120)}...` : note.content}</p>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
          <Link href={`${careFeedRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="mt-4 inline-flex rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]">
            Add note
          </Link>
        </article>

        <aside className="space-y-6">
          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Bills & Insurance</h2>
              <Link href={`${billRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-4">
              {billCounts.overdue > 0 ? (
                <div className="rounded-xl border border-[#c45c4a]/35 bg-[#fdf4f2] px-4 py-3 text-sm font-medium text-[#9b4336]">
                  {billCounts.overdue} bill{billCounts.overdue === 1 ? '' : 's'} overdue - action needed
                </div>
              ) : billCounts.dueSoon > 0 ? (
                <div className="rounded-xl border border-[#F2A97E]/45 bg-[#FDF0E8] px-4 py-3 text-sm font-medium text-[#8b4a24]">
                  {billCounts.dueSoon} bill{billCounts.dueSoon === 1 ? '' : 's'} due within 7 days
                </div>
              ) : (
                <div className="rounded-xl border border-[#7BAE8A]/35 bg-[#EBF4EE] px-4 py-3 text-sm font-medium text-[#2d5c3d]">
                  All bills up to date
                </div>
              )}
              {(bills ?? []).slice(0, 2).map((bill) => (
                <p key={bill.id} className="mt-2 text-xs text-[#5C6D5F]">
                  {bill.name}: {formatBillDate(bill.due_date)}
                </p>
              ))}
            </div>
          </article>

          <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Documents</h2>
              <Link href={`${documentRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                View all
              </Link>
            </div>
            <div className="mt-4 space-y-2 text-sm text-[#5C6D5F]">
              {['Insurance', 'Prescriptions', 'Legal', 'Other'].map((label) => (
                <div key={label} className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-3 py-2">
                  <span>{label}</span>
                  <span>{documentCounts[label] ?? 0} files</span>
                </div>
              ))}
            </div>
          </article>
        </aside>
      </section>

      <section className="rounded-[1.75rem] border border-[#7BAE8A]/20 bg-[#EBF4EE] p-6">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Emergency Information</h2>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <div>
            <p className="text-sm font-medium text-[#1A2E22]">Critical allergies</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {profile.allergies.length > 0 ? (
                profile.allergies.map((allergy) => (
                  <span key={allergy} className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-medium text-[#9b4336]">
                    {allergy}
                  </span>
                ))
              ) : (
                <span className="text-sm text-[#5C6D5F]">No allergies recorded</span>
              )}
            </div>
          </div>
          <div className="rounded-xl border border-[#7BAE8A]/25 bg-white/70 p-4">
            <p className="text-sm leading-relaxed text-[#5C6D5F]">
              First responders can scan the QR card for instant access to this information.
            </p>
            <Link href={`${qrRoutes.list}?profileId=${encodeURIComponent(profileId)}`} className="mt-3 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]">
              Generate QR Card
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
