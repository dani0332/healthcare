'use client';

import Link from 'next/link';
import { appointmentRoutes, medicationRoutes, profileRoutes } from '@/lib/routes';

type Props = { profileId: string };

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

function SummaryRow({ icon, label, value, action }: { icon: IconName | 'pills'; label: string; value: string; action?: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <IconTile name={icon} />
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-semibold text-[#20362C]">{label}</p>
        <p className="text-[11px] text-[#71877D]">{value}</p>
      </div>
      {action ?? <span className="text-sm font-semibold text-[#20362C]">6</span>}
    </div>
  );
}

const conditions = [
  { name: 'Diabetes Type 2', diagnosed: 'Diagnosed 2015', status: 'Controlled', tone: 'green' as const },
  { name: 'Hypertension', diagnosed: 'Diagnosed 2018', status: 'Controlled', tone: 'green' as const },
  { name: 'High Cholesterol', diagnosed: 'Diagnosed 2019', status: 'Monitoring', tone: 'amber' as const },
];

const allergies = [
  { name: 'Penicillin', detail: 'Rash' },
  { name: 'Peanuts', detail: 'Anaphylaxis' },
  { name: 'Pollen', detail: 'Sneezing' },
  { name: 'Shellfish', detail: 'Hives' },
];

const caregivers = [
  { name: 'Sarah Johnson', role: 'Primary Caregiver', access: 'Full Access', tone: 'green' as const, initials: 'SJ' },
  { name: 'John Smith', role: 'Caregiver', access: 'View Only', tone: 'blue' as const, initials: 'JS' },
  { name: 'Emily Clark', role: 'Family Member', access: 'View Only', tone: 'blue' as const, initials: 'EC' },
];

export function ProfileDetailLockedView({ profileId }: Props) {
  return (
    <div className="w-full space-y-6 pb-8">
      <div>
        <h1 className="text-[30px] font-semibold leading-tight tracking-[-0.03em] text-[#20362C] sm:text-[36px]">Patient Profile</h1>
        <p className="mt-1 text-base text-[#789086] sm:text-[18px]">View and manage patient information and health conditions.</p>
      </div>

      <Card className="p-5 sm:p-6">
        <div className="grid gap-6 xl:grid-cols-[minmax(360px,1.25fr)_minmax(300px,0.85fr)] xl:items-center">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-[82px] w-[82px] shrink-0 items-center justify-center overflow-hidden rounded-full border-4 border-[#EAF2EC] bg-[linear-gradient(145deg,#D9E9DE_0%,#7A9F87_100%)] text-2xl font-semibold text-white sm:h-[96px] sm:w-[96px]" aria-label="John Anderson avatar">JA</div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[24px] font-semibold leading-8 tracking-[-0.02em] text-[#20362C]">John Anderson</h2>
                <StatusBadge>Primary Patient</StatusBadge>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-[14px] text-[#30453A]">
                <p className="flex items-center gap-2"><Icon name="calendar" className="h-4 w-4 text-[#108135]" />72 Years</p>
                <p className="flex items-center gap-2"><Icon name="user" className="h-4 w-4 text-[#108135]" />Male</p>
                <p className="flex items-center gap-2"><Icon name="phone" className="h-4 w-4 text-[#108135]" />(555) 225-0198</p>
                <p className="flex min-w-0 items-center gap-2"><Icon name="pin" className="h-4 w-4 shrink-0 text-[#108135]" /><span className="truncate">123 Health St., Cityville, TX 12345</span></p>
              </div>
            </div>
          </div>
          <div className="grid gap-3 border-t border-[#EDF2EF] pt-5 text-sm sm:grid-cols-3 xl:border-l xl:border-t-0 xl:pl-8 xl:pt-0">
            <div className="flex items-center justify-between gap-4 sm:block"><p className="flex items-center gap-2 font-semibold text-[#20362C]"><span className="h-1.5 w-1.5 rounded-full bg-[#108135]" />Blood Group</p><p className="mt-1 font-semibold text-[#20362C] sm:pl-3.5">O+ (Positive)</p></div>
            <div className="flex items-center justify-between gap-4 sm:block"><p className="flex items-center gap-2 font-semibold text-[#20362C]"><span className="h-1.5 w-1.5 rounded-full bg-[#108135]" />Allergies</p><a href="#allergies" className="font-semibold text-[#108135] underline underline-offset-2 sm:mt-1 sm:block sm:pl-3.5">See details</a></div>
            <div className="flex items-center justify-between gap-4 sm:block"><p className="flex items-center gap-2 font-semibold text-[#20362C]"><span className="h-1.5 w-1.5 rounded-full bg-[#108135]" />Language</p><p className="mt-1 font-semibold text-[#20362C] sm:pl-3.5">English</p></div>
          </div>
        </div>
      </Card>

      <div className="flex gap-7 overflow-x-auto border-b border-[#DCE8E0]" role="tablist" aria-label="Patient profile sections">
        <button type="button" role="tab" aria-selected="true" className="shrink-0 border-b-2 border-[#108135] pb-3 text-sm font-semibold text-[#108135]">Overview</button>
        <button type="button" role="tab" aria-selected="false" className="shrink-0 border-b-2 border-transparent pb-3 text-sm font-medium text-[#20362C] transition hover:border-[#9BC9A8] hover:text-[#108135]">Medical Conditions</button>
        <button type="button" role="tab" aria-selected="false" className="shrink-0 border-b-2 border-transparent pb-3 text-sm font-medium text-[#20362C] transition hover:border-[#9BC9A8] hover:text-[#108135]">Medications</button>
      </div>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.08fr)_minmax(260px,0.88fr)]">
        <div className="grid items-stretch gap-5 lg:col-span-2 lg:grid-cols-2">
          <Card className="flex h-full flex-col">
            <CardHeading title="About John" icon="user" />
            <dl className="mt-5 space-y-5 text-sm mb-5">
              {[
                ['Date of Birth', 'Nov 10, 1952'],
                ['Age', '72 Years'],
                ['Gender', 'Male'],
                ['Height', '5\' 8\" (172 cm)'],
                ['Weight', '72 kg (158 lbs)'],
                ['Lives With', 'Wife'],
                ['Exercise', 'Light Walk Daily'],
              ].map(([label, value]) => <div key={label} className="flex items-center justify-between gap-4"><dt className="text-[#30453A]">{label}</dt><dd className="text-right font-semibold text-[#20362C]">{value}</dd></div>)}
            </dl>
            <Link href={profileRoutes.edit(profileId)} className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg border border-[#108135] px-4 text-sm font-semibold text-[#108135] transition hover:bg-[#F1F8F3]">Edit Information</Link>
          </Card>

          <Card className="flex h-full flex-col">
            <CardHeading title="Medical Conditions" icon="heart" />
            <div className="mt-5 space-y-3">
              {conditions.map((condition) => <div key={condition.name} className="flex items-center justify-between gap-3 rounded-lg border border-[#E1EAE5] p-3"><div className="min-w-0"><p className="font-semibold text-[#20362C]">{condition.name}</p><p className="mt-0.5 text-xs text-[#789086]">{condition.diagnosed}</p></div><StatusBadge tone={condition.tone}>{condition.status}</StatusBadge></div>)}
            </div>
            <button type="button" className="mt-auto inline-flex min-h-11 items-center justify-center rounded-lg border border-[#108135] px-4 text-sm font-semibold text-[#108135] transition hover:bg-[#F1F8F3]">View All Conditions</button>
          </Card>

          <Card id="allergies" className="lg:col-span-2">
            <CardHeading title="Allergies" icon="heart" action={<button type="button" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#108135] hover:underline"><Icon name="plus" className="h-4 w-4" />Add Allergy</button>} />
            <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {allergies.map((allergy) => <div key={allergy.name} className="rounded-lg border border-[#E1EAE5] bg-[#FBFCFB] p-3"><p className="text-sm font-semibold text-[#20362C]">{allergy.name}</p><p className="mt-1 text-xs text-[#789086]">{allergy.detail}</p></div>)}
            </div>
          </Card>
        </div>

        <aside className="grid items-start gap-5">
          <Card className="flex h-full flex-col">
            <CardHeading title="Quick Summary" />
            <div className="mt-5 space-y-4">
              <SummaryRow icon="calendar" label="Next Appointment" value="May 20, 2026 • 10:30 AM" action={<Icon name="chevron" className="h-4 w-4 text-[#20362C]" />} />
              <SummaryRow icon="pills" label="Active Medications" value="Current prescriptions" />
              <SummaryRow icon="file" label="Reports" value="Available medical reports" action={<span className="text-sm font-semibold text-[#20362C]">12</span>} />
              <SummaryRow icon="user" label="Care Team" value="Assigned caregivers" action={<span className="text-sm font-semibold text-[#20362C]">3</span>} />
            </div>
          </Card>

          <Card>
            <CardHeading title="Caregivers" action={<button type="button" className="text-sm font-semibold text-[#108135] hover:underline">View All</button>} />
            <div className="mt-5 space-y-4">
              {caregivers.map((caregiver) => <div key={caregiver.name} className="flex items-center gap-3"><div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EAF5ED] text-xs font-semibold text-[#108135]">{caregiver.initials}</div><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-[#20362C]">{caregiver.name}</p><p className="text-xs text-[#789086]">{caregiver.role}</p></div><StatusBadge tone={caregiver.tone}>{caregiver.access}</StatusBadge><Icon name="chevron" className="h-4 w-4 shrink-0 text-[#20362C]" /></div>)}
            </div>
            <button type="button" className="mt-6 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg border border-[#108135] text-sm font-semibold text-[#108135] transition hover:bg-[#F1F8F3]"><Icon name="plus" className="h-4 w-4" />Add Caregiver</button>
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
