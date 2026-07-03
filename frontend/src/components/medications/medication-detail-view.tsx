'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { formatDisplayDate } from '@/lib/date';
import { formatMedicationSchedule, getMedicationErrorMessage, stripMedicationSectionNumber } from '@/lib/medications';
import { medicationRoutes, profileRoutes } from '@/lib/routes';
import { buildGoodRxEstimateUrl } from '@/lib/goodrx';
import { useDeleteMedicationMutation, useUpdateMedicationStatusMutation } from '@/store/api/medicationsApi';
import { useGetMedicationsQuery } from '@/store/api/medicationsApi';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import type { Medication } from '@/types/medications';
import { MedicationInteractionChecker } from './medication-interaction-checker';
import { MedicationRefillPanel } from './medication-refill-panel';
import { MedicationDoseTracker } from './medication-dose-tracker';

type Props = {
  medication: Medication;
};

export function MedicationDetailView({ medication }: Props) {
  const router = useRouter();
  const [deleteMedication, deleteState] = useDeleteMedicationMutation();
  const [updateStatus, statusState] = useUpdateMedicationStatusMutation();
  const { data: activeMedications = [] } = useGetMedicationsQuery({ profileId: medication.profileId, isActive: true });
  const { data: profiles = [] } = useGetProfilesQuery();
  const zipCode = profiles.find((profile) => profile.id === medication.profileId)?.zipCode?.trim() || null;
  const medicationUses = stripMedicationSectionNumber(medication.uses);
  const medicationSideEffects = stripMedicationSectionNumber(medication.sideEffects);

  async function handleDeleteMedication() {
    if (!window.confirm('Delete this medication? This action cannot be undone.')) {
      return;
    }

    try {
      await deleteMedication(medication.id).unwrap();
      toast.success('Medication deleted.');
      router.push(medicationRoutes.list);
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not delete this medication.'));
    }
  }

  async function handleToggleStatus() {
    try {
      const updated = await updateStatus({
        medicationId: medication.id,
        data: {
          isActive: !medication.isActive,
        },
      }).unwrap();

      toast.success(updated.isActive ? 'Medication reactivated.' : 'Medication marked inactive.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not update medication status.'));
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Medication overview</p>
            <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.03em] text-[#1a2e22] sm:text-4xl">
              {medication.name}
            </h1>
            <p className="mt-2 text-sm text-[#5c6d5f]">{formatMedicationSchedule(medication)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                  medication.isActive ? 'bg-[#ebf4ee] text-[#4a7a5c]' : 'bg-[#f1efe9] text-[#6e6256]'
                }`}
              >
                {medication.isActive ? 'Active medication' : 'Inactive medication'}
              </span>
              {medication.needsReview ? (
                <span className="rounded-full bg-[#fdf0e8] px-2.5 py-1 text-xs font-semibold text-[#8b4a24]">
                  Needs review
                </span>
              ) : null}
              {medication.profileName ? (
                <span className="rounded-full border border-[#efe7de] bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">
                  {medication.profileName}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            {zipCode ? (
              <a href={buildGoodRxEstimateUrl(medication.name, zipCode)} target="_blank" rel="noopener noreferrer" className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]">
                View GoodRx estimate
              </a>
            ) : (
              <Link href={profileRoutes.edit(medication.profileId)} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2.5 text-sm font-semibold text-[#45785A] transition hover:bg-[#EBF4EE]">
                Add ZIP for local prices
              </Link>
            )}
            <button
              type="button"
              onClick={handleToggleStatus}
              disabled={statusState.isLoading}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3] disabled:opacity-60"
            >
              {statusState.isLoading ? 'Updating…' : medication.isActive ? 'Mark inactive' : 'Reactivate'}
            </button>
            <Link
              href={medicationRoutes.edit(medication.id)}
              className="rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
            >
              Edit medication
            </Link>
            <Link
              href={medicationRoutes.list}
              className="rounded-full border border-[#e6ddd3] px-4 py-2.5 text-sm font-semibold text-[#5c6d5f] transition hover:bg-[#faf7f3]"
            >
              Back to medications
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Doctor</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{medication.prescribingDoctor ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Pharmacy</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{medication.pharmacy ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Rx #</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{medication.prescriptionNumber ?? 'Not set'}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Created</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{formatDisplayDate(medication.createdAt)}</p>
        </div>
        <div className="rounded-[1.35rem] border border-[#efe7de] bg-white p-4 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#8b7d6d]">Updated</p>
          <p className="mt-2 text-base font-semibold text-[#1a2e22]">{formatDisplayDate(medication.updatedAt)}</p>
        </div>
      </section>

      <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
        <article className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Care notes</p>
          <div className="mt-4 grid gap-4">
            <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Uses</p>
              <p className="mt-2 text-sm leading-7 text-[#5c6d5f]">{medicationUses || 'No medication purpose recorded yet.'}</p>
            </div>
            <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Side effects</p>
              <p className="mt-2 text-sm leading-7 text-[#5c6d5f]">
                {medicationSideEffects || 'No side-effect guidance recorded yet.'}
              </p>
            </div>
            <div className="rounded-[1.35rem] border border-[#efe7de] bg-[#fbf8f4] p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#8b7d6d]">Notes</p>
              <p className="mt-2 text-sm leading-7 text-[#5c6d5f]">{medication.notes?.trim() || 'No extra notes recorded yet.'}</p>
            </div>
          </div>
        </article>

        <div className="space-y-6">
          <MedicationRefillPanel medication={medication} />
          {medication.isActive ? (
            <MedicationDoseTracker medicationId={medication.id} medicationName={medication.name} frequency={medication.frequency} />
          ) : null}

          {activeMedications.length >= 2 ? (
            <MedicationInteractionChecker medications={activeMedications} onlyForMedicationId={medication.id} />
          ) : null}

          <article className="rounded-[1.75rem] border border-[#c45c4a]/20 bg-[#fdf4f2] p-6">
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#9b4336]">Danger zone</p>
            <p className="mt-3 text-sm leading-7 text-[#7a3d32]">
              Delete only if this medication should be fully removed from the care record.
            </p>
            <button
              type="button"
              onClick={handleDeleteMedication}
              disabled={deleteState.isLoading}
              className="mt-4 rounded-full border border-[#c45c4a]/30 bg-white px-4 py-2 text-sm font-semibold text-[#9b4336] transition hover:bg-[#fff7f5] disabled:opacity-60"
            >
              {deleteState.isLoading ? 'Deleting…' : 'Delete medication'}
            </button>
          </article>
        </div>
      </section>
    </div>
  );
}
