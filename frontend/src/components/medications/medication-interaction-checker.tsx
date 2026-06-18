'use client';

import { useEffect, useMemo, useState } from 'react';
import { useCheckMedicationInteractionsMutation } from '@/store/api/medicationsApi';
import type { Medication, MedicationInteractionWarning } from '@/types/medications';

type Props = {
  medications: Pick<Medication, 'id' | 'name' | 'dosage'>[];
  onlyForMedicationId?: string;
};

const DISCLAIMER =
  'Drug interaction information is sourced from the FDA drug label database and is provided for informational purposes only. This is not medical advice. Always consult your pharmacist or doctor before making any changes to medications.';

function severityStyles(severity: MedicationInteractionWarning['severity']) {
  if (severity === 'severe') {
    return {
      wrap: 'border-[#e8a8a8] bg-[#FCEAEA] text-[#7a2a2a]',
      badge: 'bg-[#c45c4a] text-white',
    };
  }
  if (severity === 'moderate') {
    return {
      wrap: 'border-[#F2A97E] bg-[#FDF0E8] text-[#8b4a24]',
      badge: 'bg-[#E8B86D] text-[#1A2E22]',
    };
  }
  return {
    wrap: 'border-[#E8D4A8] bg-[#FDF4E3] text-[#7a5f1a]',
    badge: 'bg-[#E8B86D]/90 text-[#1A2E22]',
  };
}

function WarningCard({ warning }: { warning: MedicationInteractionWarning }) {
  const [open, setOpen] = useState(false);
  const styles = severityStyles(warning.severity);
  const excerpt =
    warning.description.length > 200 ? `${warning.description.slice(0, 200).trim()}...` : warning.description;

  return (
    <div className={`rounded-xl border p-4 shadow-sm ${styles.wrap}`}>
      <div className="flex gap-3">
        <span className="mt-0.5 shrink-0 text-lg text-[#E8B86D]" aria-hidden>
          !
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[#1A2E22]">
            {warning.medication1} + {warning.medication2}
          </p>
          <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${styles.badge}`}>
            {warning.severity}
          </span>
          <p className="mt-3 text-sm leading-relaxed opacity-95">{open ? warning.description : excerpt}</p>
          {warning.description.length > 200 ? (
            <button
              type="button"
              onClick={() => setOpen((value) => !value)}
              className="mt-2 text-sm font-semibold underline underline-offset-2 hover:opacity-90"
            >
              {open ? 'Show less' : 'Learn more'}
            </button>
          ) : null}
          <p className="mt-3 text-xs leading-relaxed opacity-90">
            Always consult your pharmacist or doctor before making any medication changes.
          </p>
        </div>
      </div>
    </div>
  );
}

export function MedicationInteractionChecker({ medications, onlyForMedicationId }: Props) {
  const [checkInteractions, result] = useCheckMedicationInteractionsMutation();
  const payload = useMemo(
    () =>
      medications
        .slice(0, 8)
        .map((medication) => ({ id: medication.id, name: medication.name }))
        .filter((medication) => medication.id && medication.name),
    [medications],
  );

  useEffect(() => {
    if (payload.length >= 2) {
      void checkInteractions({ medications: payload });
    }
  }, [checkInteractions, payload]);

  const warnings = useMemo(() => {
    const list = result.data?.interactions ?? [];
    if (!onlyForMedicationId) return list;
    return list.filter((warning) => warning.medication1Id === onlyForMedicationId || warning.medication2Id === onlyForMedicationId);
  }, [onlyForMedicationId, result.data?.interactions]);

  if (medications.length < 2) return null;

  return (
    <section className="bg-white" aria-labelledby="interaction-check-heading">
      <h2 id="interaction-check-heading" className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl font-medium text-[#1A2E22]">
        Drug Interaction Check
      </h2>

      <div className="mt-4 rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm sm:p-6">
        {result.isLoading ? (
          <div className="flex items-center gap-3 rounded-2xl border border-[#E8E0D8] bg-[#F3EEE8] p-5 text-sm text-[#5C6D5F]">
            <span className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[#7BAE8A] border-t-transparent" aria-hidden />
            Checking for drug interactions...
          </div>
        ) : result.isError ? (
          <p className="text-sm leading-relaxed text-[#7a5f1a]">
            Interaction check temporarily unavailable. Please consult your pharmacist.
          </p>
        ) : warnings.length === 0 ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7BAE8A]/45 bg-[#EBF4EE] px-4 py-2 text-sm font-semibold text-[#2d5c3d]">
            <span aria-hidden>OK</span>
            No known interactions detected
          </div>
        ) : (
          <ul className="space-y-4">
            {warnings.map((warning) => (
              <li key={`${warning.medication1Id}-${warning.medication2Id}`}>
                <WarningCard warning={warning} />
              </li>
            ))}
          </ul>
        )}

        <p className="mt-6 border-t border-[#E8E0D8] pt-4 text-xs leading-relaxed text-[#5C6D5F]">{DISCLAIMER}</p>
      </div>
    </section>
  );
}
