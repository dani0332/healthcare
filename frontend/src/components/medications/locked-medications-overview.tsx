'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import type { Medication } from '@/types/medications';
import { medicationRoutes } from '@/lib/routes';
import {
  calculateDaysToRefill,
  formatMedicationSchedule,
  formatRefillStatus,
  getMedicationErrorMessage,
  getMedicationRefillTone,
  getRefillToneClasses,
} from '@/lib/medications';
import { buildGoodRxEstimateUrl } from '@/lib/goodrx';
import { useDeleteMedicationMutation, useUpdateMedicationStatusMutation } from '@/store/api/medicationsApi';
import { useUpdateProfileMutation } from '@/store/api/profilesApi';
import { ExportRecordsButtons } from '@/components/shared/export-records-buttons';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';

type LockedMedicationsOverviewProps = {
  medications: Medication[];
  profileId?: string;
  /** Needed for the GoodRx price estimate, which is priced by location. */
  zipCode?: string | null;
  canAdd: boolean;
  canEdit: boolean;
  canDelete: boolean;
};

const formatDate = (value: string | null) => {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', year: 'numeric' }).format(date);
};

function MedicationIcon() {
  return <img src="/images/dashboard/pills.svg" alt="" className="h-7 w-7" aria-hidden />;
}

/** Dates print as a plain day; an ISO string in a handout is noise. */
function formatExportDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(undefined, { dateStyle: 'medium' });
}

export function LockedMedicationsOverview({ medications, profileId, zipCode = null, canAdd, canEdit, canDelete }: LockedMedicationsOverviewProps) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [filterOpen, setFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);
  const [deleteMedication, deleteState] = useDeleteMedicationMutation();
  // Carried over from the second medications table, which this one replaced. Without it
  // the only way to retire a medication from the list would be to open and edit it.
  const [updateStatus, statusState] = useUpdateMedicationStatusMutation();

  async function toggleStatus(medication: Medication) {
    try {
      await updateStatus({ medicationId: medication.id, data: { isActive: !medication.isActive } }).unwrap();
      toast.success(medication.isActive ? 'Medication marked inactive.' : 'Medication reactivated.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not update this medication.'));
    }
  }
  // The GoodRx estimate is priced by location, so a profile with no ZIP is offered a field
  // to add one inline rather than being sent to the profile editor and back.
  const [updateProfile, updateProfileState] = useUpdateProfileMutation();
  const [zipFormMedicationId, setZipFormMedicationId] = useState<string | null>(null);
  const [zipInput, setZipInput] = useState(zipCode ?? '');
  const [zipError, setZipError] = useState<string | null>(null);

  async function saveZipCode() {
    const trimmedZip = zipInput.trim();
    if (!/^\d{5}$/.test(trimmedZip)) {
      setZipError('Enter a valid 5-digit ZIP code.');
      return;
    }

    if (!profileId) {
      setZipError('Select a care profile first.');
      return;
    }

    try {
      await updateProfile({ profileId, data: { zipCode: trimmedZip } }).unwrap();
      toast.success('ZIP code saved for local price estimates.');
      setZipFormMedicationId(null);
      setZipError(null);
    } catch {
      toast.error('Could not save ZIP code.');
    }
  }
  const createHref = profileId ? `${medicationRoutes.create}?profileId=${encodeURIComponent(profileId)}` : medicationRoutes.create;

  useEffect(() => {
    const closeFilter = (event: MouseEvent) => {
      if (!filterRef.current?.contains(event.target as Node)) setFilterOpen(false);
    };
    document.addEventListener('mousedown', closeFilter);
    return () => document.removeEventListener('mousedown', closeFilter);
  }, []);

  const visibleMedications = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return medications.filter((medication) => {
      const matchesFilter = filter === 'all' || (filter === 'active' ? medication.isActive : !medication.isActive);
      const searchable = [medication.name, medication.dosage, medication.frequency].filter(Boolean).join(' ').toLowerCase();
      return matchesFilter && (!normalizedQuery || searchable.includes(normalizedQuery));
    });
  }, [filter, medications, query]);

  async function remove(medication: Medication) {
    if (!window.confirm(`Delete ${medication.name}? This action cannot be undone.`)) return;
    try {
      await deleteMedication(medication.id).unwrap();
      toast.success('Medication deleted.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not delete medication.'));
    }
  }

  return (
    <section aria-labelledby="locked-medications-title" className="pb-12">
      <div className="flex flex-wrap items-start justify-between gap-5">
        <div>
          <h1 id="locked-medications-title" className="text-[32px] font-semibold leading-none tracking-[-0.02em] text-[#1A2E22]">Medications</h1>
          <p className="mt-2 text-lg leading-7 text-[#789087]">Manage medications, dosage and schedules prescribed by the doctor</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportRecordsButtons
            options={{
              title: 'Current medications',
              profileName: medications[0]?.profileName ?? 'Care profile',
              rows: medications.filter((medication) => medication.isActive),
              note: 'Active medications only. Discontinued medications are not listed.',
              columns: [
                { header: 'Medication', value: (m) => m.name },
                { header: 'Dosage', value: (m) => m.dosage },
                { header: 'Frequency', value: (m) => m.frequency },
                { header: 'Prescribed by', value: (m) => m.prescribingDoctor },
                { header: 'Pharmacy', value: (m) => m.pharmacy },
                { header: 'Started', value: (m) => formatExportDate(m.startDate) },
                { header: 'Refill due', value: (m) => formatExportDate(m.refillDate) },
                { header: 'Refills left', value: (m) => m.refillsRemaining },
                { header: 'Taken for', value: (m) => m.uses },
                { header: 'Notes', value: (m) => m.notes },
              ],
            }}
            emptyMessage="There are no active medications to export."
          />
        {canAdd ? (
          <Link href={createHref} className="inline-flex h-12 items-center gap-3 rounded-lg bg-[#0B8738] px-7 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#08712f]">
            <span className="text-2xl font-light leading-none">+</span>
            Add Medication
          </Link>
        ) : null}
        </div>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
        <label className="flex h-[52px] w-full max-w-[330px] items-center gap-3 rounded-xl border border-[#E3EAE6] bg-white px-4 text-[#0B8738] focus-within:border-[#0B8738]">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" strokeLinecap="round" /></svg>
          <span className="sr-only">Search medications</span>
          <input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search Medication.." className="min-w-0 flex-1 bg-transparent text-sm text-[#1A2E22] outline-none placeholder:text-[#789087]" />
        </label>
        <div ref={filterRef} className="relative">
          <button type="button" onClick={() => setFilterOpen((open) => !open)} aria-haspopup="listbox" aria-expanded={filterOpen} className="flex h-[52px] items-center gap-2 rounded-xl border border-[#CFE2D5] bg-[#FBFDFC] px-4 text-sm font-medium text-[#315C42] shadow-sm transition-colors hover:border-[#8CBD99] focus:border-[#0B8738] focus:outline-none focus:ring-2 focus:ring-[#0B8738]/15">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="M4 7h16M7 12h10M10 17h4" strokeLinecap="round" /></svg>
            <span>{filter === 'all' ? 'All' : filter === 'active' ? 'Active' : 'Inactive'}</span>
            <svg className={`ml-2 transition-transform ${filterOpen ? 'rotate-180' : ''}`} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="m6 9 6 6 6-6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {filterOpen ? <div role="listbox" aria-label="Filter medications" className="absolute right-0 z-20 mt-2 w-full min-w-[150px] overflow-hidden rounded-xl border border-[#CFE2D5] bg-white p-1.5 shadow-[0_12px_28px_rgba(26,46,34,0.14)]">
            {(['all', 'active', 'inactive'] as const).map((option) => {
              const label = option === 'all' ? 'All' : option === 'active' ? 'Active' : 'Inactive';
              return <button key={option} type="button" role="option" aria-selected={filter === option} onClick={() => { setFilter(option); setFilterOpen(false); }} className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm transition ${filter === option ? 'bg-[#EBF4EE] font-semibold text-[#0B8738]' : 'text-[#315C42] hover:bg-[#F4F8F5]'}`}>{label}{filter === option ? <span aria-hidden>✓</span> : null}</button>;
            })}
          </div> : null}
        </div>
      </div>

      <div className="mt-6 overflow-hidden rounded-xl border border-[#DDE7E1] bg-white">
        <div className="border-b border-[#E7ECE9] px-6 py-5">
          <h2 className="text-xl font-semibold text-[#1A2E22]">Current medications</h2>
          <p className="mt-1 text-sm text-[#789087]">Manage active medications, schedules, refills and status.</p>
        </div>
        <div className="welluna-card-scrollbar max-h-[990px] overflow-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left">
            <thead className="bg-[#F5F8F6] text-[13px] uppercase tracking-[0.02em] text-[#1A2E22]">
              {/* These are the columns the second medications table carried. That table
                  showed the same medications again with four columns this one lacked, so the
                  two have been folded into one. "Next time" is gone: it printed an em dash
                  for every row and never had a value behind it. Start and end date now sit
                  under the schedule, which is what they describe. */}
              <tr>
                <th className="w-[22%] px-12 py-4 font-medium text-[#159447]">Medication</th>
                <th className="w-[16%] px-4 py-4 font-medium">Dose / frequency</th>
                <th className="w-[12%] px-4 py-4 font-medium">Prescriber</th>
                <th className="w-[12%] px-4 py-4 font-medium">Pharmacy</th>
                <th className="w-[14%] px-4 py-4 font-medium">Refill</th>
                <th className="w-[12%] px-4 py-4 font-medium">Local price</th>
                <th className="w-[10%] px-4 py-4 font-medium">Status</th>
                <th className="w-12 px-4 py-4 font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E7ECE9] text-sm text-[#1A2E22]">
              {visibleMedications.map((medication) => (
                <tr key={medication.id} className="h-[94px] hover:bg-[#FBFDFC]">
                  <td className="px-12 py-4">
                    <div className="flex items-center gap-3">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#EFF6F1]"><MedicationIcon /></span>
                      <div className="min-w-0"><Link href={`${medicationRoutes.detail(medication.id)}${profileId ? `?profileId=${encodeURIComponent(profileId)}` : ''}`} className="truncate font-semibold text-[#1A2E22] hover:text-[#0B8738] hover:underline">{medication.name}</Link><div className="mt-1 text-xs text-[#789087]">{medication.dosage || '—'}</div></div>
                    </div>
                  </td>
                  <td className="px-4 py-4">
                    <div>{formatMedicationSchedule(medication) || 'Not scheduled'}</div>
                    <div className="mt-1 text-xs text-[#789087]">
                      {medication.startDate ?? medication.startAt
                        ? `From ${formatDate(medication.startDate ?? medication.startAt)}`
                        : null}
                      {medication.endDate ?? medication.endAt ? ` to ${formatDate(medication.endDate ?? medication.endAt)}` : null}
                    </div>
                  </td>
                  <td className="px-4 py-4 text-sm">{medication.prescribingDoctor || '—'}</td>
                  <td className="px-4 py-4 text-sm">{medication.pharmacy || '—'}</td>
                  <td className="px-4 py-4">
                    <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${getRefillToneClasses(getMedicationRefillTone(calculateDaysToRefill(medication.refillDate)))}`}>
                      {formatRefillStatus(medication.refillDate)}
                    </span>
                    {medication.refillsRemaining != null ? (
                      <span className="mt-1 block text-xs text-[#8A9A8D]">{medication.refillsRemaining} remaining</span>
                    ) : null}
                  </td>
                  <td className="px-4 py-4 text-sm">
                    {zipCode ? (
                      <a
                        href={buildGoodRxEstimateUrl(medication.name, zipCode)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-semibold text-[#315C42] underline underline-offset-2 hover:text-[#1A2E22]"
                      >
                        View GoodRx estimate
                      </a>
                    ) : canEdit && zipFormMedicationId === medication.id ? (
                      <div className="w-40 space-y-2">
                        <input
                          value={zipInput}
                          onChange={(event) => {
                            setZipInput(event.target.value);
                            if (zipError) setZipError(null);
                          }}
                          inputMode="numeric"
                          maxLength={5}
                          placeholder="ZIP code"
                          className="w-full rounded-lg border border-[#D9E7DD] bg-white px-3 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#3B6B4E] focus:ring-2 focus:ring-[#3B6B4E]/20"
                        />
                        {zipError ? <p className="text-xs text-[#9B4336]">{zipError}</p> : null}
                        <div className="flex gap-2">
                          <button type="button" disabled={updateProfileState.isLoading} onClick={saveZipCode} className="rounded-lg bg-[#0B8738] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#08712F] disabled:opacity-60">
                            Save
                          </button>
                          <button type="button" onClick={() => { setZipFormMedicationId(null); setZipError(null); }} className="rounded-full border border-[#E8E0D8] px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] transition hover:bg-[#F6F3EE]">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : canEdit ? (
                      <button
                        type="button"
                        onClick={() => {
                          setZipInput(zipCode ?? '');
                          setZipError(null);
                          setZipFormMedicationId(medication.id);
                        }}
                        className="font-semibold text-[#315C42] underline underline-offset-2 hover:text-[#1A2E22]"
                      >
                        Add ZIP for GoodRx
                      </button>
                    ) : (
                      <span className="text-[#8A9A8D]">ZIP not set</span>
                    )}
                  </td>
                  <td className="px-4 py-4"><span className={`inline-flex min-w-[90px] justify-center rounded-md px-3 py-2 text-xs font-medium ${medication.isActive ? 'bg-[#EAF6EE] text-[#07843A]' : 'bg-[#F3F4F3] text-[#68756D]'}`}>{medication.isActive ? 'Active' : 'Inactive'}</span></td>
                  <td className="px-4 py-4">{canEdit || canDelete ? <TableActionsMenu label={`Actions for ${medication.name}`} items={[...(canEdit ? [{ label: 'Edit', href: `${medicationRoutes.edit(medication.id)}${profileId ? `?profileId=${encodeURIComponent(profileId)}` : ''}` }, { label: medication.isActive ? 'Deactivate' : 'Activate', onSelect: () => toggleStatus(medication), disabled: statusState.isLoading }] : []), ...(canDelete ? [{ label: 'Delete', onSelect: () => remove(medication), disabled: deleteState.isLoading, destructive: true }] : [])]} /> : null}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!visibleMedications.length ? <p className="px-6 py-10 text-center text-sm text-[#789087]">No medications match your search.</p> : null}
      </div>
    </section>
  );
}
