'use client';

import Link from 'next/link';
import { appointmentRoutes, billRoutes, circleRoutes, medicationRoutes, profileRoutes, qrRoutes, reportRoutes } from '@/lib/routes';
import { formatDisplayDateTime } from '@/lib/date';
import { bloodTypeLabels, calcAge, formatDateLong, initialsFromName, profileGenderLabels, profileRelationshipLabels } from '@/lib/profiles';
import { useGetAppointmentsQuery } from '@/store/api/appointmentsApi';
import { useGetCircleMembersQuery } from '@/store/api/circleApi';
import { useGetDocumentsQuery } from '@/store/api/documentsApi';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import type { CareProfile } from '@/types/profiles';

type Props = { profileId: string; profile: CareProfile | null };

type IconName =
  | 'calendar'
  | 'check'
  | 'chevron'
  | 'edit'
  | 'file'
  | 'heart'
  | 'link'
  | 'phone'
  | 'pin'
  | 'plus'
  | 'user';

function Icon({ name, className = 'h-5 w-5' }: { name: IconName; className?: string }) {
  const common = {
    className,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  };

  switch (name) {
    case 'calendar':
      return <svg {...common}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M7 3v4M17 3v4M3.5 9h17M8 13h.01M12 13h.01M16 13h.01M8 17h.01M12 17h.01" /></svg>;
    case 'check':
      return <svg {...common}><path d="m5 12 4 4L19 6" /></svg>;
    case 'chevron':
      return <svg {...common}><path d="m9 6 6 6-6 6" /></svg>;
    case 'edit':
      return <svg {...common}><path d="m14.5 5.5 4 4M5 19l3.7-.8L19.5 7.4a1.4 1.4 0 0 0 0-2l-.9-.9a1.4 1.4 0 0 0-2 0L5.8 15.3 5 19Z" /></svg>;
    case 'file':
      return <svg {...common}><path d="M6 3.5h8l4 4V20.5H6z" /><path d="M14 3.5v4h4M9 12h6M9 16h6" /></svg>;
    case 'heart':
      return <svg {...common}><path d="M20.5 8.8c0 5.5-8.5 10-8.5 10s-8.5-4.5-8.5-10A4.5 4.5 0 0 1 12 6a4.5 4.5 0 0 1 8.5 2.8Z" /></svg>;
    case 'link':
      return <svg {...common}><path d="m10 13.5 4-4M8.5 16H7a4 4 0 0 1 0-8h3M15.5 8H17a4 4 0 0 1 0 8h-3" /></svg>;
    case 'phone':
      return <svg {...common}><path d="M7 3.5 10 3l1.6 4.2-2.2 1.7a15 15 0 0 0 5.7 5.7l1.7-2.2L21 14l-.5 3a2.5 2.5 0 0 1-2.8 2C10.6 17.8 6.2 13.4 5 6.3A2.5 2.5 0 0 1 7 3.5Z" /></svg>;
    case 'pin':
      return <svg {...common}><path d="M19 10c0 5-7 10-7 10S5 15 5 10a7 7 0 1 1 14 0Z" /><circle cx="12" cy="10" r="2.2" /></svg>;
    case 'plus':
      return <svg {...common}><path d="M12 5v14M5 12h14" /></svg>;
    case 'user':
      return <svg {...common}><circle cx="12" cy="8" r="3.2" /><path d="M5.5 20a6.5 6.5 0 0 1 13 0" /></svg>;
    default:
      return null;
  }
}

function Card({ children, className = '', id }: { children: React.ReactNode; className?: string; id?: string }) {
  return <article id={id} className={`rounded-[14px] border border-[#E1EAE5] bg-white p-5 sm:p-6 ${className}`}>{children}</article>;
}

function CardHeading({ title, icon, action }: { title: string; icon?: IconName; action?: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="flex min-w-0 items-center gap-2 text-[17px] font-semibold leading-6 text-[#20362C]">
        {icon ? <Icon name={icon} className="h-5 w-5 shrink-0 text-[#108135]" /> : null}
        <span>{title}</span>
      </h2>
      {action}
    </div>
  );
}

function IconTile({ name, tone = 'green' }: { name: IconName | 'pills'; tone?: 'green' | 'blue' | 'gray' }) {
  const tones = {
    green: 'bg-[#EEF7F0] text-[#108135]',
    blue: 'bg-[#EEF5FF] text-[#2563EB]',
    gray: 'bg-[#F1F3F2] text-[#66756D]',
  };
  return <span className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[9px] ${tones[tone]}`}>{name === 'pills' ? <img src="/images/dashboard/pills.svg" alt="" className="h-[19px] w-[19px]" aria-hidden="true" /> : <Icon name={name} className="h-[19px] w-[19px]" />}</span>;
}

function StatusBadge({ children, tone = 'green' }: { children: React.ReactNode; tone?: 'green' | 'amber' | 'blue' }) {
  const tones = {
    green: 'bg-[#EAF5ED] text-[#087D38]',
    amber: 'bg-[#FFF5DE] text-[#B77800]',
    blue: 'bg-[#EAF3FF] text-[#2563EB]',
  };
  return <span className={`inline-flex rounded-[4px] px-2.5 py-1 text-[11px] font-semibold leading-4 ${tones[tone]}`}>{children}</span>;
}

function SummaryRow({ icon, label, value, action, href }: { icon: IconName | 'pills'; label: string; value: string; action?: React.ReactNode; href?: string }) {
  const content = (
    <>
      <IconTile name={icon} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-[#20362C]">{label}</p>
        <p className="text-[11px] text-[#71877D]">{value}</p>
      </div>
      {action ?? <span className="text-sm font-semibold text-[#20362C]">6</span>}
    </>
  );

  if (href) {
    return <Link href={href} className="flex items-center gap-3 rounded-lg transition hover:bg-[#F7FBF8] focus:outline-none focus:ring-2 focus:ring-[#108135]/25">{content}</Link>;
  }

  return <div className="flex items-center gap-3">{content}</div>;
}

function circleRoleLabel(role: string) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

function circleStatusLabel(status: string) {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function ProfileDetailLockedView({ profileId, profile }: Props) {
  const { data: medications } = useGetMedicationsQuery({ profileId, isActive: true }, { skip: !profile });
  const { data: appointments } = useGetAppointmentsQuery({ profileId }, { skip: !profile });
  const { data: documents } = useGetDocumentsQuery(profileId, { skip: !profile });
  const { data: circleMembers } = useGetCircleMembersQuery(profileId, { skip: !profile });
  const profileName = profile?.fullName?.trim() || 'Loading profile...';
  const age = profile ? calcAge(profile.dateOfBirth) : null;
  const relationship = profile
    ? profile.isSelf
      ? 'Primary Patient'
      : profileRelationshipLabels[profile.relationship] ?? 'Care Profile'
    : 'Loading...';
  const gender = profile ? profileGenderLabels[profile.gender] : 'Loading...';
  const bloodType = profile ? bloodTypeLabels[profile.bloodType] : 'Loading...';
  const hasAllergies = Boolean(profile?.allergies.length);
  const nextAppointment = (appointments ?? [])
    .filter((appointment) => appointment.status !== 'cancelled' && new Date(appointment.appointmentDate).getTime() >= Date.now())
    .sort((left, right) => new Date(left.appointmentDate).getTime() - new Date(right.appointmentDate).getTime())[0];
  const activeMedicationCount = medications?.filter((medication) => medication.isActive).length ?? 0;
  const documentCount = documents?.length ?? 0;
  const careTeamCount = circleMembers?.length ?? 0;
  const profileQuery = `?profileId=${encodeURIComponent(profileId)}`;

  return (
    <div className="w-full space-y-6 pb-8">
      <div>
        <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-[#20362C] sm:text-[36px]">Care Profile</h1>
        <p className="mt-1 text-base text-[#789086] sm:text-[18px]">View and manage patient information and health conditions.</p>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1.25fr)_minmax(280px,0.85fr)] lg:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-[82px] w-[82px] shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-[#EAF2EC] bg-[linear-gradient(145deg,#D9E9DE_0%,#7A9F87_100%)] text-2xl font-semibold text-white sm:h-[96px] sm:w-[96px]" aria-label={`${profileName} avatar`}>
              {profile?.photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={profile.photoUrl} alt={profileName} className="h-full w-full object-cover" />
              ) : profile ? initialsFromName(profileName) : '…'}
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-[#20362C]">{profileName}</h2>
                <StatusBadge>{relationship}</StatusBadge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-[#30453A]">
                <p className="flex items-center gap-2"><Icon name="calendar" className="h-4 w-4 text-[#108135]" />{age == null ? 'Age not provided' : `${age} Years`}</p>
                <p className="flex items-center gap-2"><Icon name="user" className="h-4 w-4 text-[#108135]" />{gender}</p>
              </div>
            </div>
          </div>
          <div className="grid gap-3 border-t border-[#EDF2EF] pt-5 text-sm sm:grid-cols-2 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0 lg:w-fit lg:justify-self-end">
            <div className="flex items-center justify-between gap-4 sm:block"><p className="flex items-center gap-2 font-semibold text-[#20362C]"><span className="h-1.5 w-1.5 rounded-full bg-[#108135]" />Blood Group</p><p className="mt-1 whitespace-nowrap font-semibold text-[#20362C] sm:pl-3.5">{bloodType}</p></div>
            <div className="flex items-center justify-between gap-4 sm:block"><p className="flex items-center gap-2 font-semibold text-[#20362C]"><span className="h-1.5 w-1.5 rounded-full bg-[#108135]" />Allergies</p>{hasAllergies ? <a href="#allergies" className="font-semibold text-[#108135] underline underline-offset-2 sm:mt-1 sm:block sm:pl-3.5">See details</a> : <span className="font-semibold text-[#5C6D5F] sm:mt-1 sm:block sm:pl-3.5">None recorded</span>}</div>
          </div>
        </div>
      </Card>

      <div className="flex gap-7 overflow-x-auto border-b border-[#DCE8E0]" role="tablist" aria-label="Patient profile sections">
        <button type="button" role="tab" aria-selected="true" className="shrink-0 border-b-2 border-[#108135] pb-3 text-sm font-semibold text-[#108135]">Overview</button>
      </div>

      {/* Even thirds, stretched. The columns were 1fr, 1.08fr and 0.88fr, which is what made
          the cards read as slightly different sizes for no reason anybody could see. */}
      <div className="grid items-stretch gap-5 lg:grid-cols-3">
        <div className="grid items-stretch gap-5 lg:col-span-2 lg:grid-cols-2">
          <Card className="flex h-full flex-col">
            <CardHeading title={profile ? `About ${profileName}` : 'About profile'} icon="user" />
            <dl className="mt-5 space-y-5 text-sm mb-5">
              {[
                ['Date of Birth', profile ? formatDateLong(profile.dateOfBirth) : 'Loading...'],
                ['Age', profile ? (age == null ? 'Not provided' : `${age} Years`) : 'Loading...'],
                ['Gender', profile ? gender : 'Loading...'],
              ].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-4"><dt className="text-[#30453A]">{label}</dt><dd className="text-right font-semibold text-[#20362C]">{value}</dd></div>)}
            </dl>
            <Link href={profileRoutes.edit(profileId)} className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg border border-[#108135] px-4 text-sm font-semibold text-[#108135] transition hover:bg-[#F1F8F3]">Edit Information</Link>
          </Card>

          <Card className="flex h-full flex-col">
            <CardHeading title="Medical Conditions" icon="heart" />
            <div className="mt-5 space-y-3">
              {!profile ? <p className="rounded-lg border border-[#E1EAE5] p-3 text-sm text-[#789086]">Loading profile...</p> : profile.medicalConditions.length > 0 ? profile.medicalConditions.map((condition) => <div key={condition} className="rounded-lg border border-[#E1EAE5] p-3"><p className="font-semibold text-[#20362C]">{condition}</p></div>) : <p className="rounded-lg border border-[#E1EAE5] p-3 text-sm text-[#789086]">No medical conditions recorded.</p>}
            </div>
            <button type="button" className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg border border-[#108135] px-4 text-sm font-semibold text-[#108135] transition hover:bg-[#F1F8F3]">View All Conditions</button>
          </Card>

          <Card id="allergies" className="lg:col-span-2">
            <CardHeading title="Allergies" icon="heart" action={<button type="button" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#108135] hover:underline"><Icon name="plus" className="h-4 w-4" />Add Allergy</button>} />
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {!profile ? <p className="col-span-full rounded-lg border border-[#E1EAE5] p-3 text-sm text-[#789086]">Loading profile...</p> : profile.allergies.length > 0 ? profile.allergies.map((allergy) => <div key={allergy} className="rounded-lg border border-[#E1EAE5] bg-[#FBFCFB] p-3"><p className="text-sm font-semibold text-[#20362C]">{allergy}</p></div>) : <p className="col-span-full rounded-lg border border-[#E1EAE5] p-3 text-sm text-[#789086]">No allergies recorded.</p>}
            </div>
          </Card>
        </div>

          <Card className="lg:col-span-2 border-[#108135]/25 bg-[#F1F8F3]">
            <CardHeading title="Emergency Information" icon="heart" />
            <div className="mt-5 grid gap-5 md:grid-cols-2">
              <div>
                <p className="text-sm font-semibold text-[#20362C]">Critical allergies</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {!profile ? (
                    <span className="text-sm text-[#789086]">Loading...</span>
                  ) : profile.allergies.length > 0 ? (
                    profile.allergies.map((allergy) => (
                      <span
                        key={allergy}
                        className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-semibold text-[#9b4336]"
                      >
                        {allergy}
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-[#789086]">No allergies recorded</span>
                  )}
                </div>

                <p className="mt-5 text-sm font-semibold text-[#20362C]">Emergency contact</p>
                {profile?.emergencyContactName || profile?.emergencyContactPhone ? (
                  <p className="mt-1 text-sm text-[#30453A]">
                    {profile.emergencyContactName ?? 'Name not recorded'}
                    {profile.emergencyContactPhone ? (
                      <>
                        {' · '}
                        <a href={`tel:${profile.emergencyContactPhone}`} className="font-semibold text-[#108135] hover:underline">
                          {profile.emergencyContactPhone}
                        </a>
                      </>
                    ) : null}
                  </p>
                ) : (
                  <p className="mt-1 text-sm text-[#789086]">No emergency contact recorded</p>
                )}
              </div>

              <div className="rounded-lg border border-[#108135]/25 bg-white p-4">
                <p className="text-sm leading-6 text-[#30453A]">
                  First responders can scan the LunaTag for instant access to this information, without needing an
                  account.
                </p>
                <Link
                  href={`${qrRoutes.list}${profileQuery}`}
                  className="mt-3 inline-flex min-h-11 items-center justify-center rounded-lg bg-[#108135] px-4 text-sm font-semibold text-white transition hover:bg-[#0B722F]"
                >
                  Set up LunaTag
                </Link>
              </div>
            </div>
          </Card>

        <aside className="grid items-start gap-5">
          <Card className="flex h-full flex-col">
            <CardHeading title="Quick Summary" />
            <div className="mt-5 space-y-4">
              <SummaryRow href={`${appointmentRoutes.list}${profileQuery}`} icon="calendar" label="Next Appointment" value={nextAppointment ? formatDisplayDateTime(nextAppointment.appointmentDate) : 'No upcoming appointments'} action={<Icon name="chevron" className="h-4 w-4 text-[#20362C]" />} />
              <SummaryRow href={`${medicationRoutes.list}${profileQuery}`} icon="pills" label="Active Medications" value="Current prescriptions" action={<span className="text-sm font-semibold text-[#20362C]">{activeMedicationCount}</span>} />
              <SummaryRow href={`${reportRoutes.list}${profileQuery}`} icon="file" label="Reports" value="Available medical reports" action={<span className="text-sm font-semibold text-[#20362C]">{documentCount}</span>} />
              <SummaryRow href={`${circleRoutes.list}${profileQuery}`} icon="user" label="Care Team" value="Assigned caregivers" action={<span className="text-sm font-semibold text-[#20362C]">{careTeamCount}</span>} />
              <SummaryRow href={`${billRoutes.list}${profileQuery}`} icon="file" label="Bills & Insurance" value="Premiums and care expenses" action={<Icon name="chevron" className="h-4 w-4 text-[#20362C]" />} />
            </div>
          </Card>

          <Card>
            <CardHeading title="Caregivers" action={<Link href={`${circleRoutes.list}${profileQuery}`} className="text-sm font-semibold text-[#108135] hover:underline">View All</Link>} />
            <div className="mt-5 space-y-4">
              {!profile || !circleMembers ? <p className="rounded-lg border border-[#E1EAE5] p-3 text-sm text-[#789086]">Loading caregivers...</p> : circleMembers.length > 0 ? circleMembers.slice(0, 3).map((caregiver) => {
                const caregiverName = caregiver.fullName?.trim() || caregiver.email;
                const tone = caregiver.status === 'pending' ? 'amber' : caregiver.status === 'active' ? 'green' : 'blue';

                return <Link key={caregiver.id} href={`${circleRoutes.list}${profileQuery}`} className="flex items-center gap-3 rounded-lg transition hover:bg-[#F7FBF8] focus:outline-none focus:ring-2 focus:ring-[#108135]/25"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF5ED] text-xs font-semibold text-[#108135]">{initialsFromName(caregiverName)}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#20362C]">{caregiverName}</p><p className="text-xs text-[#789086]">{circleRoleLabel(caregiver.role)}</p></div><StatusBadge tone={tone}>{circleStatusLabel(caregiver.status)}</StatusBadge><Icon name="chevron" className="h-4 w-4 shrink-0 text-[#20362C]" /></Link>;
              }) : <p className="rounded-lg border border-[#E1EAE5] p-3 text-sm text-[#789086]">No caregivers added.</p>}
            </div>
            <Link href={`${circleRoutes.list}${profileQuery}`} className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#108135] text-sm font-semibold text-[#108135] transition hover:bg-[#F1F8F3]"><Icon name="plus" className="h-4 w-4" />Add Caregiver</Link>
          </Card>
        </aside>
      </div>

      <div className="sr-only">
        <Link href={`${appointmentRoutes.list}?profileId=${encodeURIComponent(profileId)}`}>Appointments</Link>
        <Link href={`${medicationRoutes.list}?profileId=${encodeURIComponent(profileId)}`}>Medications</Link>
      </div>
    </div>
  );
}
