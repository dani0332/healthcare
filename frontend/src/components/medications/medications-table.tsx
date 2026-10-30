'use client';

import { useState } from 'react';
import Link from 'next/link';
import { toast } from 'sonner';
import { calculateDaysToRefill, formatMedicationSchedule, formatRefillStatus, getMedicationErrorMessage, getMedicationRefillTone, getRefillToneClasses } from '@/lib/medications';
import { medicationRoutes } from '@/lib/routes';
import { useDeleteMedicationMutation, useUpdateMedicationStatusMutation } from '@/store/api/medicationsApi';
import type { Medication } from '@/types/medications';
import { TableActionsMenu } from '@/components/shared/table-actions-menu';
import { buildGoodRxEstimateUrl } from '@/lib/goodrx';
import { useUpdateProfileMutation } from '@/store/api/profilesApi';

type Props = {
  medications: Medication[];
  profileId: string;
  zipCode: string | null;
  canEdit?: boolean;
  canDelete?: boolean;
};

export function MedicationsTable({ medications, profileId, zipCode, canEdit = true, canDelete = true }: Props) {
  const [updateStatus, statusState] = useUpdateMedicationStatusMutation();
  const [deleteMedication, deleteState] = useDeleteMedicationMutation();
  const [updateProfile, updateProfileState] = useUpdateProfileMutation();
  const [zipFormMedicationId, setZipFormMedicationId] = useState<string | null>(null);
  const [zipInput, setZipInput] = useState(zipCode ?? '');
  const [zipError, setZipError] = useState<string | null>(null);
  const rows = [...medications].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));

  async function saveZipCode() {
    const trimmedZip = zipInput.trim();
    if (!/^\d{5}$/.test(trimmedZip)) {
      setZipError('Enter a valid 5-digit ZIP code.');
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

  async function toggle(medication: Medication) {
    try {
      await updateStatus({ medicationId: medication.id, data: { isActive: !medication.isActive } }).unwrap();
      toast.success(medication.isActive ? 'Medication marked inactive.' : 'Medication reactivated.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not update medication status.'));
    }
  }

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
    <section className="mt-6 overflow-hidden rounded-xl border border-[#DDE7E1] bg-white" aria-labelledby="medications-table-title">
      <div className="border-b border-[#E7ECE9] px-6 py-5">
        <h2 id="medications-table-title" className="text-xl font-semibold text-[#1A2E22]">Current medications</h2>
        <p className="mt-1 text-sm text-[#789087]">Manage active medications, schedules, refills and status.</p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-sm text-[#5C6D5F]">
          <thead className="border-b border-[#E7ECE9] bg-[#F5F8F6] text-[11px] font-bold uppercase tracking-[0.12em] text-[#52675C]">
            <tr><th className="px-5 py-4">Medication</th><th className="px-4 py-4">Dose / frequency</th><th className="px-4 py-4">Prescriber</th><th className="px-4 py-4">Pharmacy</th><th className="px-4 py-4">Refill</th><th className="px-4 py-4">Local price</th><th className="px-4 py-4">Status</th><th className="px-5 py-4 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-[#EDF2EE]">
            {rows.map((medication) => {
              const refillTone = getMedicationRefillTone(calculateDaysToRefill(medication.refillDate));
              const refillOverdue = medication.isActive && refillTone === 'overdue';

              return (
              <tr key={medication.id} className={`align-middle transition-colors hover:bg-[#F7FAF8] ${refillOverdue ? 'bg-[#FFFBF2]' : ''}`}>
                <td className="px-5 py-5"><Link href={medicationRoutes.detail(medication.id)} className="font-semibold text-[#1A2E22] hover:text-[#108135] hover:underline">{medication.name}</Link>{medication.needsReview ? <span className="ml-2 inline-flex rounded-md border border-[#B8D9C2] bg-[#EBF4EE] px-2.5 py-1 text-[11px] font-semibold text-[#2D6A4F]">Needs review</span> : null}</td>
                <td className="px-4 py-5">{formatMedicationSchedule(medication)}</td>
                <td className="px-4 py-5">{medication.prescribingDoctor || '-'}</td>
                <td className="px-4 py-5">{medication.pharmacy || '-'}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">
                  {refillOverdue ? (
                    <div className="inline-flex max-w-[180px] flex-col rounded-xl border border-[#E7C98B] bg-[#FFF8E8] px-3 py-2 shadow-[0_8px_18px_rgba(170,126,45,0.08)]">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#8A6A24]">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#D29A35] text-[10px] leading-none text-white" aria-hidden>
                          !
                        </span>
                        Past due refill
                      </span>
                      <span className="mt-1 text-xs font-semibold text-[#7A622B]">{formatRefillStatus(medication.refillDate)}</span>
                      {medication.refillsRemaining != null ? <span className="mt-1 text-xs text-[#7D8F83]">{medication.refillsRemaining} remaining</span> : null}
                    </div>
                  ) : (
                    <>
                      <span className={`inline-flex rounded-md px-2.5 py-1 text-xs font-semibold ${getRefillToneClasses(refillTone)}`}>
                        {formatRefillStatus(medication.refillDate)}
                      </span>
                      {medication.refillsRemaining != null ? <span className="mt-1 block text-xs text-[#8A9A8D]">{medication.refillsRemaining} remaining</span> : null}
                    </>
                  )}
                </td>
                <td className="px-4 py-4">
                  {zipCode ? (
                    <a href={buildGoodRxEstimateUrl(medication.name, zipCode)} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#315C42] underline underline-offset-2 hover:text-[#1A2E22]">View GoodRx estimate<span className="mt-0.5 block text-xs font-normal text-[#8A9A8D]">ZIP {zipCode}</span></a>
                  ) : canEdit && zipFormMedicationId === medication.id ? (
                    <div className="w-44 space-y-2">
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
                        <button type="button" disabled={updateProfileState.isLoading} onClick={saveZipCode} className="rounded-lg bg-[#0B8738] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#08712F] disabled:opacity-60">Save</button>
                        <button type="button" onClick={() => { setZipFormMedicationId(null); setZipError(null); }} className="rounded-full border border-[#E8E0D8] px-3 py-1.5 text-xs font-semibold text-[#5C6D5F] transition hover:bg-[#F3EEE8]">Cancel</button>
                      </div>
                    </div>
                  ) : canEdit ? (
                    <button type="button" onClick={() => { setZipInput(zipCode ?? ''); setZipError(null); setZipFormMedicationId(medication.id); }} className="font-semibold text-[#315C42] underline underline-offset-2 hover:text-[#1A2E22]">
                      Add ZIP for GoodRx
                    </button>
                  ) : (
                    <span className="text-[#8A9A8D]">ZIP not set</span>
                  )}
                </td>
                <td className="px-4 py-4"><span className={`inline-flex rounded-md border px-3 py-1 text-xs font-semibold ${medication.isActive ? 'border-[#B8D9C2] bg-[#EBF4EE] text-[#2D6A4F]' : 'border-[#DCE4DE] bg-[#F5F8F6] text-[#5C6D5F]'}`}>{medication.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="px-5 py-4"><TableActionsMenu label={`Actions for ${medication.name}`} items={[{ label: 'Open medication', href: medicationRoutes.detail(medication.id) }, ...(canEdit ? [{ label: 'Edit', href: medicationRoutes.edit(medication.id) }, { label: medication.isActive ? 'Deactivate' : 'Activate', onSelect: () => toggle(medication), disabled: statusState.isLoading }] : []), ...(canDelete ? [{ label: 'Delete', onSelect: () => remove(medication), disabled: deleteState.isLoading, destructive: true }] : [])]} /></td>
              </tr>
            );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
