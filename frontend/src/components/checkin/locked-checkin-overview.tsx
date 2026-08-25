'use client';

import { useEffect, useMemo, useState } from 'react';
import { FEELING_OPTIONS, getCheckinErrorMessage } from '@/lib/checkins';
import { useUpsertCheckinMutation } from '@/store/api/checkinsApi';
import type { Checkin, CheckinAppetite, CheckinMood, CheckinQuality } from '@/types/checkins';
import { lockedCheckinHistory, lockedCheckinSummary } from './locked-checkin-data';

type Props = { profileId: string; profileName: string; checkinDate: string; todayRow: Checkin | null };
const levels = ['Poor', 'Fair', 'Good', 'Excellent'] as const;
const moods: { label: string; value: Exclude<CheckinMood, 'content'> }[] = [
  { label: 'Sad', value: 'sad' }, { label: 'Anxious', value: 'anxious' }, { label: 'Neutral', value: 'neutral' }, { label: 'Calm', value: 'calm' }, { label: 'Happy', value: 'happy' },
];

function SummaryIcon({ type }: { type: string }) {
  const path = type === 'pill' ? <><rect x="5" y="8" width="14" height="8" rx="4" transform="rotate(-45 12 12)" /><path d="m9 9 6 6" /></> : type === 'vitals' ? <><path d="M3 12h4l2-5 4 10 2-5h6" /><path d="M12 21S4 16 4 9a4 4 0 0 1 8-2 4 4 0 0 1 8 2c0 7-8 12-8 12Z" /></> : type === 'people' ? <><circle cx="9" cy="8" r="3" /><circle cx="16" cy="10" r="2.5" /><path d="M3 20c.5-4 2.5-6 6-6s5.5 2 6 6M14 15c3 0 5 1.5 6 4" /></> : <><rect x="5" y="4" width="14" height="16" rx="2" /><path d="M8 2v4M16 2v4M5 9h14M9 13h.01M13 13h.01M9 16h.01" /></>;
  return <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{path}</svg>;
}

function Choice({ label, selected, onClick }: { label: string; selected: boolean; onClick: () => void }) {
  return <button type="button" onClick={onClick} className={`rounded-full border px-4 py-1.5 text-xs font-medium transition ${selected ? 'border-[#0B8738] bg-[#0B8738] text-white' : 'border-[#D9E3DD] bg-white text-[#1A2E22] hover:border-[#0B8738]'}`}>{label}</button>;
}

export function LockedCheckinOverview({ profileId, profileName, checkinDate, todayRow }: Props) {
  const [upsertCheckin, upsertState] = useUpsertCheckinMutation();
  const [feeling, setFeeling] = useState(todayRow?.feelingScore ?? 3);
  const [meds, setMeds] = useState(todayRow?.medicationsTaken === false ? 'No' : 'Yes');
  const [appetite, setAppetite] = useState<CheckinAppetite>(todayRow?.appetite ?? 'good');
  const [sleep, setSleep] = useState<CheckinQuality>(todayRow?.sleepQuality ?? 'good');
  const [mood, setMood] = useState<Exclude<CheckinMood, 'content'>>(todayRow?.mood === 'content' ? 'calm' : todayRow?.mood ?? 'neutral');
  const [notes, setNotes] = useState(todayRow?.notes ?? '');
  const [error, setError] = useState<string | null>(null);
  const [historyQuery, setHistoryQuery] = useState('');

  useEffect(() => {
    setFeeling(todayRow?.feelingScore ?? 3); setMeds(todayRow?.medicationsTaken === false ? 'No' : 'Yes'); setAppetite(todayRow?.appetite ?? 'good'); setSleep(todayRow?.sleepQuality ?? 'good'); setMood(todayRow?.mood === 'content' ? 'calm' : todayRow?.mood ?? 'neutral'); setNotes(todayRow?.notes ?? '');
  }, [todayRow]);

  const history = useMemo(() => lockedCheckinHistory.filter((item) => Object.values(item).join(' ').toLowerCase().includes(historyQuery.toLowerCase())), [historyQuery]);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(null);
    try { await upsertCheckin({ profileId, checkinDate, feelingScore: feeling, medicationsTaken: meds === 'Yes', appetite, sleepQuality: sleep, mood, notes }).unwrap(); }
    catch (submitError) { setError(getCheckinErrorMessage(submitError)); }
  }

  return <section aria-labelledby="locked-checkin-title" className="pb-12">
    <h1 id="locked-checkin-title" className="text-[36px] font-semibold leading-none tracking-[-0.02em] text-[#1A2E22]">Caregiver Check-in</h1>
    <p className="mt-2 text-lg leading-7 text-[#789087]">Stay updated with daily check-ins, health observations, and care notes from your caregiver.</p>
    <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">{lockedCheckinSummary.map((item) => <div key={`${item.label}-${item.icon}`} className="flex min-h-[110px] items-center gap-4 rounded-xl border border-[#DDE7E1] bg-white p-5"><span className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#EFF7F1] text-[#0B8738]"><SummaryIcon type={item.icon} /></span><div className="min-w-0"><p className="text-xs text-[#1A2E22]">{item.label}</p><p className="mt-1 truncate text-sm font-semibold text-[#1A2E22]">{item.value}</p><p className="mt-1 truncate text-xs text-[#789087]">{item.detail}</p></div></div>)}</div>
    <div className="mt-7 grid gap-6 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form onSubmit={submit} className="rounded-xl border border-[#DDE7E1] bg-white p-6 sm:p-7">
        <h2 className="text-lg font-semibold text-[#1A2E22]">Today’s Check-in</h2><p className="mt-1 text-sm text-[#789087]">How is {profileName} doing today?</p>
        {error ? <p className="mt-4 rounded-lg bg-[#FDF1F0] p-3 text-sm text-[#A54439]">{error}</p> : null}
        <h3 className="mt-5 text-sm font-semibold text-[#1A2E22]">Overall mood</h3>
        <div className="mt-3 grid grid-cols-5 gap-2">{FEELING_OPTIONS.map((item) => <button type="button" key={item.score} onClick={() => setFeeling(item.score)} className={`flex min-h-[80px] flex-col items-center justify-center rounded-lg border px-1 text-[11px] font-semibold ${feeling === item.score ? 'border-[#BFD9C6] bg-[#F3FAF5]' : 'border-[#DDE7E1] bg-white'}`}><span className="text-2xl">{item.emoji}</span><span className="mt-1">{item.label}</span></button>)}</div>
        <h3 className="mt-6 text-sm font-semibold text-[#1A2E22]">Medications taken today?</h3><div className="mt-3 flex gap-2"><button type="button" onClick={() => setMeds('Yes')} className={`h-10 w-20 rounded-md text-sm font-semibold ${meds === 'Yes' ? 'bg-[#0B8738] text-white' : 'border border-[#0B8738] text-[#1A2E22]'}`}>Yes</button><button type="button" onClick={() => setMeds('No')} className={`h-10 w-20 rounded-md text-sm font-semibold ${meds === 'No' ? 'bg-[#0B8738] text-white' : 'border border-[#0B8738] text-[#1A2E22]'}`}>No</button></div>
        <div className="mt-6 grid gap-5 sm:grid-cols-2"><div><h3 className="text-xs font-semibold text-[#1A2E22]">How was their appetite?</h3><div className="mt-3 flex flex-wrap gap-1.5">{levels.map((level) => <Choice key={level} label={level} selected={appetite === level.toLowerCase()} onClick={() => setAppetite(level.toLowerCase() as CheckinAppetite)} />)}</div></div><div><h3 className="text-xs font-semibold text-[#1A2E22]">How did they sleep?</h3><div className="mt-3 flex flex-wrap gap-1.5">{levels.map((level) => <Choice key={level} label={level} selected={sleep === level.toLowerCase()} onClick={() => setSleep(level.toLowerCase() as CheckinQuality)} />)}</div></div></div>
        <h3 className="mt-6 text-xs font-semibold text-[#1A2E22]">Mood today?</h3><div className="mt-3 flex flex-wrap gap-1.5">{moods.map((item) => <Choice key={item.value} label={item.label} selected={mood === item.value} onClick={() => setMood(item.value)} />)}</div>
        <label htmlFor="locked-checkin-notes" className="mt-6 block text-xs font-semibold text-[#1A2E22]">Anything else for the care circle?</label><textarea id="locked-checkin-notes" value={notes} onChange={(event) => setNotes(event.target.value)} rows={3} maxLength={500} className="mt-3 w-full resize-none rounded-lg border border-[#DDE7E1] px-4 py-3 text-sm outline-none focus:border-[#0B8738]" placeholder="Add a note, observation, or anything important to share..." /><button type="submit" disabled={upsertState.isLoading} className="mt-5 w-full rounded-lg bg-[#0B8738] py-3.5 text-sm font-semibold text-white transition hover:bg-[#08712f] disabled:opacity-60">{upsertState.isLoading ? 'Saving...' : "✓  Save today's check-in"}</button>
      </form>
      <section className="overflow-hidden rounded-xl border border-[#DDE7E1] bg-white"><div className="p-6 sm:p-7"><div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold text-[#1A2E22]">Today’s Check-in</h2><p className="mt-1 text-sm text-[#789087]">How is {profileName} doing today?</p></div><button type="button" className="text-sm font-semibold text-[#0B8738]">View All</button></div><div className="mt-5 flex gap-2"><label className="flex h-12 flex-1 items-center gap-2 rounded-lg border border-[#DDE7E1] px-4 text-[#0B8738]"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg><input value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} className="min-w-0 flex-1 text-sm outline-none" placeholder="Search Medication.." /></label><button type="button" className="h-12 rounded-lg border border-[#DDE7E1] px-4 text-sm">Filter⌄</button></div></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-xs"><thead className="bg-[#F5F8F6] uppercase text-[10px] text-[#5C6D5F]"><tr>{['Date','Overall mood','Medication','Appetite','Sleep','Notes',''].map((heading) => <th key={heading} className="px-4 py-3 font-medium">{heading}</th>)}</tr></thead><tbody className="divide-y divide-[#E7ECE9]">{history.map((item) => <tr key={`${item.time}-${item.notes}`}><td className="px-4 py-4 font-medium">{item.date}<br />{item.time}</td><td className="px-4 py-4"><span className="mr-1">●</span>{item.mood}</td><td className="px-4 py-4"><span className={`rounded-full px-3 py-1 ${item.medication === 'Yes' ? 'bg-[#DDF3E2] text-[#07843A]' : 'bg-[#FDE8EC] text-[#D44756]'}`}>{item.medication}</span></td><td className="px-4 py-4"><span className="rounded-full bg-[#DDF3E2] px-3 py-1 text-[#07843A]">{item.appetite}</span></td><td className="px-4 py-4"><span className="rounded-full bg-[#DDF3E2] px-3 py-1 text-[#07843A]">{item.sleep}</span></td><td className="max-w-[150px] px-4 py-4 text-[#789087]">{item.notes}</td><td className="px-4 py-4 text-lg">⋮</td></tr>)}</tbody></table></div><div className="flex items-center justify-between px-6 py-4 text-sm text-[#789087]"><span>Showing 1 to {history.length} of 16 items</span><span className="flex gap-2"><button type="button" className="h-8 w-8 rounded-md border border-[#DDE7E1]">‹</button><button type="button" className="h-8 w-8 rounded-md border border-[#0B8738] text-[#0B8738]">1</button><button type="button" className="h-8 w-8 rounded-md border border-[#DDE7E1]">›</button></span></div></section>
    </div>
    <div className="mt-6 flex items-center gap-4 rounded-xl border border-[#DDE7E1] bg-[#F5FAF6] p-5 text-sm text-[#789087]"><span className="text-xl text-[#0B8738]">♢</span><div><p className="font-medium text-[#567363]">Your care circle will be notified about today’s check-in.</p><p>This helps everyone stay informed and provide the best support.</p></div></div>
  </section>;
}
