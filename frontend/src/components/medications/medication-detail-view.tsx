'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import type { ReactNode } from 'react';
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

function InfoTile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="flex min-h-[88px] items-center gap-3 rounded-xl border border-[#DCE8E0] bg-white p-4 shadow-[0_8px_20px_rgba(26,46,34,0.03)] sm:p-5">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#EBF4EE] text-[#16803B]" aria-hidden>
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="4" y="5" width="16" height="15" rx="2" />
          <path d="M8 3v4M16 3v4M4 9h16" />
          <path d="m9 14 2 2 4-4" />
        </svg>
      </span>
      <div className="min-w-0">
        <p className="text-xs font-medium text-[#5C6D5F]">{label}</p>
        <p className="mt-1 truncate text-sm font-semibold text-[#1A2E22]">{value}</p>
      </div>
    </div>
  );
}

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
    <div className="space-y-8 pb-12">
      <section className="rounded-none border-0 bg-transparent p-0 shadow-none">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium text-[#789087]">Medication Overview</p>
            <h1 className="mt-1 font-display text-4xl font-semibold tracking-[-0.04em] text-[#1A2E22] sm:text-5xl">
              {medication.name}
            </h1>
            <p className="mt-2 text-base text-[#789087]">{formatMedicationSchedule(medication)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <span
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  medication.isActive ? 'bg-[#DDF2E2] text-[#16803B]' : 'bg-[#F3F4F3] text-[#5C6D5F]'
                }`}
              >
                {medication.isActive ? 'Active medication' : 'Inactive medication'}
              </span>
              {medication.needsReview ? (
                <span className="rounded-md bg-[#FFF0E2] px-2.5 py-1 text-xs font-semibold text-[#B06A2A]">
                  Needs review
                </span>
              ) : null}
              {medication.profileName ? (
                <span className="rounded-md border border-[#DCE8E0] bg-white px-2.5 py-1 text-xs font-semibold text-[#5C6D5F]">
                  {medication.profileName}
                </span>
              ) : null}
            </div>
          </div>

          <div className="flex flex-wrap gap-2 lg:justify-end">
            {zipCode ? (
              <a href={buildGoodRxEstimateUrl(medication.name, zipCode)} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-[#9FC8AA] bg-white px-4 py-2.5 text-sm font-semibold text-[#315C42] transition hover:bg-[#F3F8F4]">
                View GoodRx estimate
              </a>
            ) : (
              <Link href={profileRoutes.edit(medication.profileId)} className="rounded-lg border border-[#9FC8AA] bg-white px-4 py-2.5 text-sm font-semibold text-[#315C42] transition hover:bg-[#F3F8F4]">
                Add ZIP for local prices
              </Link>
            )}
            <button
              type="button"
              onClick={handleToggleStatus}
              disabled={statusState.isLoading}
              className="rounded-lg border border-[#DCE8E0] px-4 py-2.5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8] disabled:opacity-60"
            >
              {statusState.isLoading ? 'Updating…' : medication.isActive ? 'Mark inactive' : 'Reactivate'}
            </button>
            <Link
              href={medicationRoutes.edit(medication.id)}
              className="rounded-lg bg-[#16803B] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0D6D2D]"
            >
              Edit medication
            </Link>
            <Link
              href={medicationRoutes.list}
              className="rounded-lg border border-[#DCE8E0] px-4 py-2.5 text-sm font-semibold text-[#5C6D5F] transition hover:bg-[#F7FBF8]"
            >
              Back to medications
            </Link>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <InfoTile label="Doctor" value={medication.prescribingDoctor ?? 'Not set'} />
        <InfoTile label="Pharmacy" value={medication.pharmacy ?? 'Not set'} />
        <InfoTile label="Rx #" value={medication.prescriptionNumber ?? 'Not set'} />
        <InfoTile label="Created" value={formatDisplayDate(medication.createdAt)} />
        <InfoTile label="Updated" value={formatDisplayDate(medication.updatedAt)} />
      </section>

      <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(22rem,0.9fr)]">
        <article className="rounded-2xl border border-[#DCE8E0] bg-white p-5 shadow-[0_12px_28px_rgba(26,46,34,0.04)] sm:p-6">
          <h2 className="text-2xl font-semibold tracking-[-0.03em] text-[#1A2E22]">Care Notes</h2>
          <div className="mt-5 grid gap-3">
            <div className="rounded-xl border border-[#E8F0EA] bg-[#F7FBF8] p-5">
              <p className="text-sm font-semibold text-[#1A2E22]">Uses</p>
              <p className="mt-1 text-sm leading-6 text-[#789087]">{medicationUses || 'No medication purpose recorded yet.'}</p>
            </div>
            <div className="rounded-xl border border-[#E8F0EA] bg-[#F7FBF8] p-5">
              <p className="text-sm font-semibold text-[#1A2E22]">Side Effects</p>
              <p className="mt-1 text-sm leading-6 text-[#789087]">
                {medicationSideEffects || 'No side-effect guidance recorded yet.'}
              </p>
            </div>
            <div className="rounded-xl border border-[#E8F0EA] bg-[#F7FBF8] p-5">
              <p className="text-sm font-semibold text-[#1A2E22]">Notes</p>
              <p className="mt-1 text-sm leading-6 text-[#789087]">{medication.notes?.trim() || 'No extra notes recorded yet.'}</p>
            </div>
          </div>
        </article>

        <div className="space-y-6">
          {medication.isActive ? (
            <MedicationDoseTracker medicationId={medication.id} medicationName={medication.name} frequency={medication.frequency} />
          ) : null}
          <MedicationRefillPanel medication={medication} />

          {activeMedications.length >= 2 ? (
            <MedicationInteractionChecker medications={activeMedications} onlyForMedicationId={medication.id} />
          ) : null}

          <article className="rounded-2xl border border-[#F0C8C1] bg-[#FFF8F6] p-5 sm:p-6">
            <p className="text-sm font-semibold text-[#C45C4A]">Danger Zone</p>
            <p className="mt-3 text-sm leading-6 text-[#7A3D32]">
              Delete only if this medication should be fully removed from the care record.
            </p>
            <button
              type="button"
              onClick={handleDeleteMedication}
              disabled={deleteState.isLoading}
              className="mt-4 rounded-lg border border-[#E8B8AE] bg-white px-4 py-2 text-sm font-semibold text-[#C45C4A] transition hover:bg-[#FFF0ED] disabled:opacity-60"
            >
              {deleteState.isLoading ? 'Deleting…' : 'Delete medication'}
            </button>
          </article>
        </div>
      </section>
    </div>
  );
}
