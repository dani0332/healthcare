'use client';

import Link from 'next/link';
import { toast } from 'sonner';
import { formatMedicationSchedule, formatRefillStatus, getMedicationErrorMessage } from '@/lib/medications';
import { medicationRoutes } from '@/lib/routes';
import { useDeleteMedicationMutation, useUpdateMedicationStatusMutation } from '@/store/api/medicationsApi';
import type { Medication } from '@/types/medications';

export function MedicationsTable({ medications }: { medications: Medication[] }) {
  const [updateStatus, statusState] = useUpdateMedicationStatusMutation();
  const [deleteMedication, deleteState] = useDeleteMedicationMutation();
  const rows = [...medications].sort((a, b) => Number(b.isActive) - Number(a.isActive) || a.name.localeCompare(b.name));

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
    <div className="overflow-hidden rounded-2xl border border-[#E8E0D8] bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[980px] text-left text-sm">
          <thead className="border-b border-[#E8E0D8] bg-[#F3EEE8] text-xs font-semibold uppercase tracking-[0.08em] text-[#5C6D5F]">
            <tr><th className="px-5 py-3">Medication</th><th className="px-4 py-3">Dose / frequency</th><th className="px-4 py-3">Prescriber</th><th className="px-4 py-3">Pharmacy</th><th className="px-4 py-3">Refill</th><th className="px-4 py-3">Status</th><th className="px-5 py-3 text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-[#E8E0D8]">
            {rows.map((medication) => (
              <tr key={medication.id} className="align-top hover:bg-[#FDF8F4]">
                <td className="px-5 py-4"><Link href={medicationRoutes.detail(medication.id)} className="font-semibold text-[#1A2E22] hover:underline">{medication.name}</Link>{medication.needsReview ? <span className="ml-2 rounded-full bg-[#FDF0E8] px-2 py-0.5 text-[11px] font-semibold text-[#8B4A24]">Needs review</span> : null}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{formatMedicationSchedule(medication)}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{medication.prescribingDoctor || '-'}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{medication.pharmacy || '-'}</td>
                <td className="px-4 py-4 text-[#5C6D5F]">{formatRefillStatus(medication.refillDate)}{medication.refillsRemaining != null ? <span className="block text-xs text-[#8A9A8D]">{medication.refillsRemaining} remaining</span> : null}</td>
                <td className="px-4 py-4"><span className={`rounded-full px-3 py-1 text-xs font-semibold ${medication.isActive ? 'bg-[#EBF4EE] text-[#4A7A5C]' : 'bg-[#F1EFE9] text-[#6E6256]'}`}>{medication.isActive ? 'Active' : 'Inactive'}</span></td>
                <td className="px-5 py-4"><div className="flex justify-end gap-3"><Link href={medicationRoutes.edit(medication.id)} className="font-semibold text-[#45785A] hover:underline">Edit</Link><button type="button" disabled={statusState.isLoading} onClick={() => void toggle(medication)} className="font-semibold text-[#5C6D5F] hover:underline disabled:opacity-50">{medication.isActive ? 'Deactivate' : 'Activate'}</button><button type="button" disabled={deleteState.isLoading} onClick={() => void remove(medication)} className="font-semibold text-[#9B4336] hover:underline disabled:opacity-50">Delete</button></div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
