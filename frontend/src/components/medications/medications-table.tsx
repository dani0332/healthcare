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
};

export function MedicationsTable({ medications, profileId, zipCode, canEdit = true }: Props) {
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
    <div className="mt-6 overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1100px] text-left text-sm">
          <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
            <tr><th className="px-5 py-3">Medication</th><th className="px-4 py-3">Dose / frequency</th><th className="px-4 py-3">Prescriber</th><th className="px-4 py-3">Pharmacy</th><th className="px-4 py-3">Refill</th><th className="px-4 py-3">Local price</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E8E0D8]">
            {rows.map((medication) => {
              const refillTone = getMedicationRefillTone(calculateDaysToRefill(medication.refillDate));
              const refillOverdue = medication.isActive && refillTone === 'overdue';

              return (
              <tr key={medication.id} className={`align-top hover:bg-[#FDF8F4] ${refillOverdue ? 'bg-[#fff7f5]' : ''}`}>
                <td className="px-5 py-4"><Link href={medicationRoutes.detail(medication.id)} className="font-semibold text-[#1A2E22] hover:underline">{medication.name}</Link>{medication.needsReview ? <span className="ml-2 rounded-full bg-[#FDF0E8] px-2 py-0.5 text-[11px] font-semibold text-[#8B4A24]">Needs review</span> : null}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{formatMedicationSchedule(medication)}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{medication.prescribingDoctor || '-'}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{medication.pharmacy || '-'}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">
                  {refillOverdue ? (
                    <div className="inline-flex max-w-[180px] flex-col rounded-xl border border-[#E6B8AF] bg-[#FFF7F5] px-3 py-2 shadow-[0_8px_18px_rgba(155,67,54,0.08)]">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9B4336]">
                        <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#C45C4A] text-[10px] leading-none text-white" aria-hidden>
                          !
                        </span>
                        Past due refill
                      </span>
                      <span className="mt-1 text-xs font-semibold text-[#7A3D32]">{formatRefillStatus(medication.refillDate)}</span>
                      {medication.refillsRemaining != null ? <span className="mt-1 text-xs text-[#7D8F83]">{medication.refillsRemaining} remaining</span> : null}
                    </div>
                  ) : (
                    <>
                      <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${getRefillToneClasses(refillTone)}`}>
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
                        <button type="button" disabled={updateProfileState.isLoading} onClick={saveZipCode} className="rounded-full bg-[#3B6B4E] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#315C42] disabled:opacity-60">Save</button>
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
                <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${medication.isActive ? 'bg-[#EBF4EE] text-[#315C42]' : 'bg-[#F1EFE9] text-[#6E6256]'}`}>{medication.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="px-5 py-4"><TableActionsMenu label={`Actions for ${medication.name}`} items={canEdit ? [{ label: 'Open medication', href: medicationRoutes.detail(medication.id) }, { label: 'Edit', href: medicationRoutes.edit(medication.id) }, { label: medication.isActive ? 'Deactivate' : 'Activate', onSelect: () => toggle(medication), disabled: statusState.isLoading }, { label: 'Delete', onSelect: () => remove(medication), disabled: deleteState.isLoading, destructive: true }] : [{ label: 'Open medication', href: medicationRoutes.detail(medication.id) }]} /></td>
              </tr>
            );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
