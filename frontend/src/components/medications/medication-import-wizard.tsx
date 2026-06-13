'use client';

import Papa from 'papaparse';
import Link from 'next/link';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { medicationFrequencyOptions, getMedicationErrorMessage } from '@/lib/medications';
import { medicationRoutes } from '@/lib/routes';
import { useImportMedicationsMutation } from '@/store/api/medicationsApi';
import type { MedicationImportItem } from '@/types/medications';

type Props = {
  profileId: string;
  profileName: string;
  existingMedicationNames: string[];
};

type DraftRow = {
  name: string;
  dosage: string;
  frequency: string;
  prescribingDoctor: string;
  pharmacy: string;
  refillDate: string;
  notes: string;
};

type ReviewStatus = 'ready' | 'needs-review' | 'duplicate' | 'error';

const emptyRow: DraftRow = {
  name: '',
  dosage: '',
  frequency: '',
  prescribingDoctor: '',
  pharmacy: '',
  refillDate: '',
  notes: '',
};

function normalize(value: string) {
  return value.trim();
}

function toImportItem(row: DraftRow, needsReview: boolean): MedicationImportItem {
  return {
    name: normalize(row.name),
    dosage: normalize(row.dosage) || null,
    frequency: normalize(row.frequency) || null,
    prescribingDoctor: normalize(row.prescribingDoctor) || null,
    pharmacy: normalize(row.pharmacy) || null,
    refillDate: normalize(row.refillDate) || null,
    notes: normalize(row.notes) || null,
    needsReview,
  };
}

export function MedicationImportWizard({ profileId, profileName, existingMedicationNames }: Props) {
  const [rows, setRows] = useState<DraftRow[]>([{ ...emptyRow }]);
  const [csvSizeBytes, setCsvSizeBytes] = useState<number | undefined>(undefined);
  const [reviewMode, setReviewMode] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; skippedDuplicates: number; firstNeedsReviewMedicationId: string | null } | null>(null);
  const [importMedications, importState] = useImportMedicationsMutation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const existingNames = useMemo(() => new Set(existingMedicationNames.map((name) => name.trim().toLowerCase())), [existingMedicationNames]);

  const reviewedRows = useMemo(() => {
    return rows.map((row) => {
      const name = normalize(row.name);
      const dosage = normalize(row.dosage);
      const frequency = normalize(row.frequency);
      let status: ReviewStatus = 'ready';

      if (!name) status = 'error';
      else if (existingNames.has(name.toLowerCase())) status = 'duplicate';
      else if (!dosage || !frequency) status = 'needs-review';

      return { row, status };
    });
  }, [existingNames, rows]);

  function setRow(index: number, patch: Partial<DraftRow>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((current) => [...current, { ...emptyRow }]);
  }

  function removeRow(index: number) {
    setRows((current) => (current.length === 1 ? current : current.filter((_, rowIndex) => rowIndex !== index)));
  }

  function handleCsvFile(file: File) {
    setCsvSizeBytes(file.size);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (result) => {
        const parsedRows = (result.data ?? []).map((item) => ({
          name: item.medication_name ?? item.name ?? item.medication ?? '',
          dosage: item.dosage ?? item.dose ?? '',
          frequency: item.frequency ?? item.schedule ?? '',
          prescribingDoctor: item.prescribing_doctor ?? item.doctor ?? '',
          pharmacy: item.pharmacy ?? '',
          refillDate: item.refill_date ?? item.refill ?? '',
          notes: item.notes ?? '',
        }));

        if (parsedRows.length === 0) {
          toast.error('No medication rows were found in this CSV.');
          return;
        }

        setRows(parsedRows);
      },
      error: () => {
        toast.error('This CSV could not be read.');
      },
    });
  }

  async function handleImport() {
    try {
      const medications = reviewedRows
        .filter((item) => item.status === 'ready' || item.status === 'needs-review')
        .map((item) => toImportItem(item.row, item.status === 'needs-review'));

      if (medications.length === 0) {
        toast.error('No valid medications are ready to import.');
        return;
      }

      const result = await importMedications({
        profileId,
        medications,
        csvSizeBytes,
      }).unwrap();

      setImportResult(result);
      setReviewMode(false);
      toast.success('Medication import completed.');
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not import these medications.'));
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">Import medications</h1>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Import medications for <span className="font-semibold text-[#1a2e22]">{profileName}</span> using CSV or manual entry.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white"
          >
            Upload CSV
          </button>
          <button
            type="button"
            onClick={() => setReviewMode(true)}
            className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f]"
          >
            Review import
          </button>
          <Link href={medicationRoutes.list} className="rounded-full border border-[#e6ddd3] px-4 py-2 text-sm font-semibold text-[#5c6d5f]">
            Back to medications
          </Link>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file) handleCsvFile(file);
          }}
        />
      </section>

      {importResult ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Import complete</p>
          <h2 className="mt-2 text-2xl font-semibold text-[#1a2e22]">{importResult.imported} medications imported</h2>
          <p className="mt-2 text-sm text-[#5c6d5f]">{importResult.skippedDuplicates} duplicate entries were skipped.</p>
        </section>
      ) : null}

      {reviewMode ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#4A7A5C]">Review & confirm</p>
              <p className="mt-2 text-sm text-[#5c6d5f]">Duplicates will be skipped. Missing dosage or frequency will be marked as needs review.</p>
            </div>
            <button
              type="button"
              onClick={handleImport}
              disabled={importState.isLoading}
              className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white"
            >
              {importState.isLoading ? 'Importing…' : 'Import medications'}
            </button>
          </div>

          <div className="mt-4 overflow-x-auto rounded-[1.25rem] border border-[#efe7de]">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-[#fbf8f4]">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Name</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Dosage</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Frequency</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Status</th>
                </tr>
              </thead>
              <tbody>
                {reviewedRows.map((item, index) => (
                  <tr key={`${item.row.name}-${index}`} className={index % 2 ? 'bg-[#faf9f7]' : 'bg-white'}>
                    <td className="px-3 py-2">{item.row.name || '—'}</td>
                    <td className="px-3 py-2">{item.row.dosage || '—'}</td>
                    <td className="px-3 py-2">{item.row.frequency || '—'}</td>
                    <td className="px-3 py-2">
                      <span className="rounded-full bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">{item.status}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          {rows.map((row, index) => (
            <article key={index} className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="xl:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Medication name</label>
                  <input value={row.name} onChange={(event) => setRow(index, { name: event.target.value })} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Dosage</label>
                  <input value={row.dosage} onChange={(event) => setRow(index, { dosage: event.target.value })} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Frequency</label>
                  <select value={row.frequency} onChange={(event) => setRow(index, { frequency: event.target.value })} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm">
                    <option value="">Select frequency…</option>
                    {medicationFrequencyOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Doctor</label>
                  <input value={row.prescribingDoctor} onChange={(event) => setRow(index, { prescribingDoctor: event.target.value })} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Pharmacy</label>
                  <input value={row.pharmacy} onChange={(event) => setRow(index, { pharmacy: event.target.value })} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Refill date</label>
                  <input type="date" value={row.refillDate} onChange={(event) => setRow(index, { refillDate: event.target.value })} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div className="xl:col-span-4">
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Notes</label>
                  <textarea value={row.notes} onChange={(event) => setRow(index, { notes: event.target.value })} rows={3} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
              </div>
              <div className="mt-4 flex justify-end">
                <button type="button" onClick={() => removeRow(index)} className="text-sm font-semibold text-[#9b4336]">
                  Remove row
                </button>
              </div>
            </article>
          ))}

          <button type="button" onClick={addRow} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A]">
            Add another medication
          </button>
        </section>
      )}
    </div>
  );
}
