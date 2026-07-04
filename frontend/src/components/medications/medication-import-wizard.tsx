'use client';

import Papa from 'papaparse';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import { medicationFrequencyOptions, getMedicationErrorMessage } from '@/lib/medications';
import { medicationRoutes } from '@/lib/routes';
import { MedicationNameCombobox } from '@/components/medications/medication-name-combobox';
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
  refillsRemaining: string;
  prescriptionNumber: string;
  uses: string;
  sideEffects: string;
  notes: string;
  isActive: boolean;
};

type ReviewStatus = 'ready' | 'needs-review' | 'duplicate' | 'error';
type ImportMethod = 'csv' | 'manual';

const STEP_LABELS = ['Choose method', 'Add medications', 'Review & confirm', 'Done'] as const;

const emptyRow: DraftRow = {
  name: '',
  dosage: '',
  frequency: '',
  prescribingDoctor: '',
  pharmacy: '',
  refillDate: '',
  refillsRemaining: '',
  prescriptionNumber: '',
  uses: '',
  sideEffects: '',
  notes: '',
  isActive: true,
};

const MAX_CSV_BYTES = 1024 * 1024;
const MAX_IMPORT_ROWS = 500;

const csvAliases: Record<keyof DraftRow, string[]> = {
  name: ['name', 'medication', 'medicine', 'drug', 'med name', 'medication name', 'medicine name', 'drug name'],
  dosage: ['dosage', 'dose', 'strength', 'amount'],
  frequency: ['frequency', 'freq', 'schedule', 'how often', 'directions', 'sig'],
  prescribingDoctor: ['prescribing doctor', 'doctor', 'prescriber', 'physician'],
  pharmacy: ['pharmacy', 'drugstore'],
  refillDate: ['refill date', 'refill', 'next refill'],
  refillsRemaining: ['refills remaining', 'remaining refills', 'refill count'],
  prescriptionNumber: ['rx', 'rx #', 'rx number', 'prescription', 'prescription #', 'prescription number'],
  uses: ['uses', 'use', 'indication', 'reason'],
  sideEffects: ['side effects', 'side effect', 'adverse effects'],
  notes: ['notes', 'note', 'comments'],
  isActive: ['active', 'is active', 'status'],
};

function normalize(value: string) {
  return value.trim();
}

function normalizeHeader(value: string) {
  return value.replace(/^\uFEFF/, '').toLowerCase().replace(/[\s_-]+/g, ' ').trim();
}

function readCsvValue(row: Record<string, string>, field: keyof typeof csvAliases) {
  const aliases = csvAliases[field];
  const match = Object.entries(row).find(([header]) => aliases.includes(normalizeHeader(header)));
  return normalize(match?.[1] ?? '');
}

function parseActive(value: string) {
  return !['false', 'no', '0', 'inactive', 'discontinued'].includes(value.toLowerCase());
}

function isValidDate(value: string) {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function toImportItem(row: DraftRow, needsReview: boolean): MedicationImportItem {
  return {
    name: normalize(row.name),
    dosage: normalize(row.dosage) || null,
    frequency: normalize(row.frequency) || null,
    prescribingDoctor: normalize(row.prescribingDoctor) || null,
    pharmacy: normalize(row.pharmacy) || null,
    refillDate: normalize(row.refillDate) || null,
    refillsRemaining: normalize(row.refillsRemaining) ? Number.parseInt(normalize(row.refillsRemaining), 10) : null,
    prescriptionNumber: normalize(row.prescriptionNumber) || null,
    uses: normalize(row.uses) || null,
    sideEffects: normalize(row.sideEffects) || null,
    notes: normalize(row.notes) || null,
    needsReview,
    isActive: row.isActive,
  };
}

function downloadMedicationTemplate() {
  const csv = [
    [
      'medication_name',
      'dosage',
      'frequency',
      'prescribing_doctor',
      'pharmacy',
      'refill_date',
      'refills_remaining',
      'rx_number',
      'uses',
      'side_effects',
      'notes',
      'active',
    ].join(','),
    [
      'Metformin',
      '500 mg',
      'Twice daily',
      'Dr. Smith',
      'CVS Pharmacy',
      '2026-08-01',
      '2',
      'RX123456',
      'Blood sugar control',
      'Nausea',
      'Take with food',
      'true',
    ].join(','),
  ].join('\n');
  const url = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = 'welluna-medication-template.csv';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

function Progress({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol className="grid grid-cols-2 gap-3 md:grid-cols-4">
      {STEP_LABELS.map((label, index) => {
        const step = (index + 1) as 1 | 2 | 3 | 4;
        const active = step === current;
        const done = step < current;
        return (
          <li key={label} className="flex items-center gap-3">
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                done
                  ? 'bg-[#7BAE8A] text-white'
                  : active
                    ? 'border-2 border-[#7BAE8A] bg-white text-[#4A7A5C]'
                    : 'border border-[#D7D7D7] bg-[#F5F5F5] text-[#9A9A9A]'
              }`}
            >
              {step}
            </span>
            <span className="text-xs text-[#5C6D5F]">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function CsvDropZone({
  error,
  onBrowse,
  onDrop,
  onTemplate,
}: {
  error?: string | null;
  onBrowse: () => void;
  onDrop: (event: React.DragEvent<HTMLDivElement>) => void;
  onTemplate: () => void;
}) {
  return (
    <div>
      <div
        onDrop={onDrop}
        onDragOver={(event) => event.preventDefault()}
        className="rounded-2xl border-2 border-dashed border-[#D8CFC5] bg-[#F3EEE8] p-8 text-center"
      >
        <p className="text-2xl" aria-hidden>
          ^
        </p>
        <p className="mt-2 font-medium text-[#1A2E22]">Drop your CSV file here</p>
        <p className="mt-1 text-sm text-[#5C6D5F]">or click to browse</p>
        <p className="mt-2 text-xs text-[#8A9A8D]">Supports .csv files exported from Medisafe or any spreadsheet</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={onBrowse} className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white">
            Browse file
          </button>
          <button type="button" onClick={onTemplate} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A]">
            Download template
          </button>
        </div>
      </div>
      {error ? <p className="mt-3 text-sm text-[#A32D2D]">{error}</p> : null}
      <AcceptedCsvFormats />
    </div>
  );
}

function AcceptedCsvFormats() {
  return (
    <details className="mt-4 rounded-xl border border-[#E8E0D8] bg-white/70 p-3">
      <summary className="cursor-pointer list-none text-sm font-medium text-[#5C6D5F] [&::-webkit-details-marker]:hidden">
        <span className="inline-flex items-center gap-1.5">
          Accepted CSV formats
          <span aria-hidden>down</span>
        </span>
      </summary>

      <div className="mt-3 space-y-4 text-xs text-[#5C6D5F]">
        <FormatExample
          title="1) Medisafe export format example"
          headers={['Drug Name', 'Dose', 'Frequency', 'Instructions', 'Doctor', 'Pharmacy']}
          row={['Metformin', '500mg', 'Twice daily', 'Take with food', 'Dr. Smith', 'CVS Pharmacy']}
        />
        <FormatExample
          title="2) Generic spreadsheet format example"
          headers={['medication', 'dosage', 'schedule', 'prescriber', 'drugstore', 'notes']}
          row={['Lisinopril', '10mg', 'Once daily', 'Dr. Lee', 'Walgreens', 'Morning dose']}
        />
        <FormatExample
          title="3) Welluna template format example"
          headers={['medication_name', 'dosage', 'frequency', 'prescribing_doctor', 'pharmacy', 'refill_date', 'notes']}
          row={['Metformin', '500mg', 'Twice daily', 'Dr. Smith', 'CVS Pharmacy', '2026-08-01', 'Take with food']}
        />
      </div>
    </details>
  );
}

function FormatExample({ title, headers, row }: { title: string; headers: string[]; row: string[] }) {
  return (
    <div>
      <p className="mb-1 font-semibold text-[#1A2E22]">{title}</p>
      <div className="overflow-x-auto rounded-lg border border-[#E8E0D8] bg-white">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead className="bg-[#FAFAF9]">
            <tr>
              {headers.map((header) => (
                <th key={header} className="border-b border-[#E8E0D8] px-2 py-1 font-semibold text-[#5C6D5F]">
                  {header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {row.map((cell, index) => (
                <td key={`${cell}-${index}`} className="px-2 py-1 text-[#5C6D5F]">
                  {cell}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
}

export function MedicationImportWizard({ profileId, profileName, existingMedicationNames }: Props) {
  const router = useRouter();
  const [method, setMethod] = useState<ImportMethod>('manual');
  const [started, setStarted] = useState(false);
  const [rows, setRows] = useState<DraftRow[]>([{ ...emptyRow }]);
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvSizeBytes, setCsvSizeBytes] = useState<number | undefined>(undefined);
  const [reviewMode, setReviewMode] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; skippedDuplicates: number; firstNeedsReviewMedicationId: string | null } | null>(null);
  const [importMedications, importState] = useImportMedicationsMutation();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const existingNames = useMemo(() => new Set(existingMedicationNames.map((name) => name.trim().toLowerCase())), [existingMedicationNames]);

  const reviewedRows = useMemo(() => {
    const seenNames = new Set(existingNames);
    return rows.map((row) => {
      const name = normalize(row.name);
      const dosage = normalize(row.dosage);
      const frequency = normalize(row.frequency);
      const normalizedName = name.toLowerCase();
      const refillsRemaining = normalize(row.refillsRemaining);
      let status: ReviewStatus = 'ready';

      if (!name || !isValidDate(normalize(row.refillDate))) status = 'error';
      else if (refillsRemaining && (!/^\d+$/.test(refillsRemaining) || Number(refillsRemaining) > 99)) status = 'error';
      else if (seenNames.has(normalizedName)) status = 'duplicate';
      else if (!dosage || !frequency) status = 'needs-review';

      if (name && status !== 'duplicate') seenNames.add(normalizedName);

      return { row, status };
    });
  }, [existingNames, rows]);
  const validImportCount = reviewedRows.filter((item) => item.status === 'ready' || item.status === 'needs-review').length;

  function setRow(index: number, patch: Partial<DraftRow>) {
    setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, ...patch } : row)));
  }

  function addRow() {
    setRows((current) => [...current, { ...emptyRow }]);
  }

  function removeRow(index: number) {
    setRows((current) => current.filter((_, rowIndex) => rowIndex !== index));
  }

  function handleCsvFile(file: File) {
    setCsvError(null);
    if (!file.name.toLowerCase().endsWith('.csv')) {
      setCsvError('Please upload a .csv file.');
      return;
    }

    if (file.size > MAX_CSV_BYTES) {
      setCsvError('CSV file must be 1MB or smaller.');
      return;
    }

    setCsvSizeBytes(file.size);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: 'greedy',
      complete: (result) => {
        if (result.errors.length > 0) {
          const rowNumber = result.errors[0]?.row != null ? result.errors[0].row + 2 : 'unknown';
          setCsvError(`CSV could not be read near row ${rowNumber}.`);
          return;
        }

        const parsedRows = (result.data ?? []).slice(0, MAX_IMPORT_ROWS).map((item) => ({
          name: readCsvValue(item, 'name'),
          dosage: readCsvValue(item, 'dosage'),
          frequency: readCsvValue(item, 'frequency'),
          prescribingDoctor: readCsvValue(item, 'prescribingDoctor'),
          pharmacy: readCsvValue(item, 'pharmacy'),
          refillDate: readCsvValue(item, 'refillDate'),
          refillsRemaining: readCsvValue(item, 'refillsRemaining'),
          prescriptionNumber: readCsvValue(item, 'prescriptionNumber'),
          uses: readCsvValue(item, 'uses'),
          sideEffects: readCsvValue(item, 'sideEffects'),
          notes: readCsvValue(item, 'notes'),
          isActive: parseActive(readCsvValue(item, 'isActive')),
        })).filter((item) => Object.entries(item).some(([key, value]) => key !== 'isActive' && Boolean(value)));

        if (parsedRows.length === 0) {
          setCsvError('No medication rows were found in this CSV.');
          return;
        }

        setMethod('csv');
        setRows(parsedRows);
        setStarted(true);
        setReviewMode(true);
        if ((result.data?.length ?? 0) > MAX_IMPORT_ROWS) {
          toast.warning(`Only the first ${MAX_IMPORT_ROWS} rows can be imported at once.`);
        }
      },
      error: () => {
        setCsvError('This CSV could not be read.');
      },
    });
  }

  function handleCsvDrop(event: React.DragEvent<HTMLDivElement>) {
    event.preventDefault();
    const file = event.dataTransfer.files?.[0];
    if (file) {
      handleCsvFile(file);
    }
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
      toast.success(`${result.imported} medication${result.imported === 1 ? '' : 's'} saved.`);
      router.push(`${medicationRoutes.list}?profileId=${encodeURIComponent(profileId)}`);
    } catch (error) {
      toast.error(getMedicationErrorMessage(error, 'Could not import these medications.'));
    }
  }

  if (!started) {
    return (
      <main className="mx-auto w-full max-w-[1180px] pb-12">
        <Link href={medicationRoutes.list} className="inline-flex items-center gap-2 text-sm font-medium text-[#45785A] hover:text-[#1A2E22]"><span aria-hidden>‹</span> Back to medications</Link>
        <p className="mt-10 text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Medication import</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-4xl font-medium text-[#1A2E22]">Import medications for {profileName}</h1>

        <section className="mt-10 rounded-2xl border border-[#E8E0D8] bg-white p-10 shadow-sm">
          <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
            {['Choose method', 'Add medications', 'Review & confirm', 'Done'].map((label, index) => (
              <div key={label} className="flex items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 text-sm font-semibold ${index === 0 ? 'border-[#7BAE8A] text-[#4A7A5C]' : 'border-[#E8E0D8] bg-[#FAFAF9] text-[#9CA89E]'}`}>{index + 1}</span>
                <span className="text-sm text-[#5C6D5F]">{label}</span>
              </div>
            ))}
          </div>

          <h2 className="mt-12 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1A2E22]">Choose import method</h2>
          <div className="mt-7 grid gap-4 md:grid-cols-3">
            <button type="button" onClick={() => setMethod('csv')} className={`min-h-[180px] rounded-2xl border p-6 text-left transition ${method === 'csv' ? 'border-[#7BAE8A] bg-[#EBF4EE]' : 'border-[#E8E0D8] bg-white hover:border-[#7BAE8A]'}`}>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3EEE8] text-[#8B7D9D]"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M6 3h8l4 4v14H6V3Z" /><path d="M14 3v5h5M9 12h6M9 16h6" /></svg></span>
              <span className="mt-4 block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">Upload CSV</span>
              <span className="mt-2 block text-sm leading-6 text-[#5C6D5F]">From Medisafe, CareZone export, or any spreadsheet</span>
            </button>

            <div className="relative min-h-[180px] rounded-2xl border border-[#E8E0D8] bg-[#FAFAF9] p-6 opacity-70">
              <span className="absolute right-5 top-5 rounded-full bg-[#FDF3EC] px-3 py-1 text-xs font-semibold text-[#B06A2A]">Coming soon</span>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F3EEE8] text-[#8A9A8D]"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden><path d="M4 8h16v10H4V8Z" /><circle cx="12" cy="13" r="3" /><path d="m8 8 1.5-2h5L16 8" /></svg></span>
              <span className="mt-4 block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#5C6D5F]">Scan bottle</span>
              <span className="mt-2 block text-sm text-[#8A9A8D]">Photo of prescription label</span>
            </div>

            <button type="button" onClick={() => setMethod('manual')} className={`min-h-[180px] rounded-2xl border p-6 text-left transition ${method === 'manual' ? 'border-[#7BAE8A] bg-[#EBF4EE]' : 'border-[#E8E0D8] bg-white hover:border-[#7BAE8A]'}`}>
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#FDF3EC] text-[#F28B68]"><svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden><path d="m4 20 4.5-1L19 8.5 15.5 5 5 15.5 4 20Z" /><path d="m13.5 7 3.5 3.5" /></svg></span>
              <span className="mt-4 block font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">Type manually</span>
              <span className="mt-2 block text-sm text-[#5C6D5F]">Enter each medication</span>
            </button>
          </div>

          <button type="button" onClick={() => setStarted(true)} className="mt-7 rounded-full bg-[#7BAE8A] px-7 py-3 text-sm font-semibold text-white shadow-sm hover:bg-[#4A7A5C]">Continue</button>
          <input ref={fileInputRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) handleCsvFile(file); }} />
        </section>
      </main>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <Progress current={reviewMode ? 3 : 2} />
        <h1 className="mt-8 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#1a2e22]">
          {reviewMode ? 'Import medications' : 'Add medications'}
        </h1>
        <p className="mt-3 text-sm leading-7 text-[#5c6d5f]">
          Import medications for <span className="font-semibold text-[#1a2e22]">{profileName}</span> using CSV or manual entry.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition ${reviewMode ? 'border border-[#e6ddd3] bg-white text-[#5c6d5f] hover:bg-[#fbf8f4]' : 'bg-[#7BAE8A] text-white hover:bg-[#4A7A5C]'}`}
          >
            Upload CSV
          </button>
          <button
            type="button"
            onClick={() => setReviewMode(true)}
            disabled={method === 'csv' && csvSizeBytes == null}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${reviewMode ? 'bg-[#7BAE8A] text-white shadow-sm hover:bg-[#4A7A5C]' : 'border border-[#e6ddd3] bg-white text-[#5c6d5f] hover:bg-[#fbf8f4]'}`}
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

      {method === 'csv' && !reviewMode ? (
        <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
          <CsvDropZone
            error={csvError}
            onBrowse={() => fileInputRef.current?.click()}
            onDrop={handleCsvDrop}
            onTemplate={downloadMedicationTemplate}
          />
        </section>
      ) : null}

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
              disabled={importState.isLoading || validImportCount === 0}
              className="rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#4A7A5C] disabled:cursor-not-allowed disabled:bg-[#B9C8BD]"
            >
              {importState.isLoading ? 'Saving...' : `Save medication${validImportCount === 1 ? '' : 's'}`}
            </button>
          </div>

          <div className="mt-4 overflow-x-auto rounded-[1.25rem] border border-[#efe7de]">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-[#fbf8f4]">
                <tr>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Name</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Dosage</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Frequency</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Doctor</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Pharmacy</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Refills</th>
                  <th className="px-3 py-2 text-left font-semibold text-[#1a2e22]">Status</th>
                  <th className="px-3 py-2 text-right font-semibold text-[#1a2e22]">Actions</th>
                </tr>
              </thead>
              <tbody>
                {reviewedRows.length ? reviewedRows.map((item, index) => (
                  <tr key={`${item.row.name}-${index}`} className={index % 2 ? 'bg-[#faf9f7]' : 'bg-white'}>
                    <td className="px-3 py-2">{item.row.name || '-'}</td>
                    <td className="px-3 py-2">{item.row.dosage || '-'}</td>
                    <td className="px-3 py-2">{item.row.frequency || '-'}</td>
                    <td className="px-3 py-2">{item.row.prescribingDoctor || '-'}</td>
                    <td className="px-3 py-2">{item.row.pharmacy || '-'}</td>
                    <td className="px-3 py-2">{item.row.refillsRemaining || '-'}</td>
                    <td className="px-3 py-2">
                      <span className="rounded-full bg-[#fbf8f4] px-2.5 py-1 text-xs font-semibold text-[#5c6d5f]">{item.status}</span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        onClick={() => removeRow(index)}
                        className="text-xs font-semibold text-[#9B4336] underline underline-offset-2 transition hover:text-[#7A3D32]"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                )) : (
                  <tr>
                    <td colSpan={8} className="px-3 py-8 text-center text-sm text-[#5C6D5F]">
                      No rows ready for review. Upload a CSV or add medications manually.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </section>
      ) : method === 'manual' ? (
        <section className="space-y-4">
          {rows.map((row, index) => (
            <article key={index} className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
              <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
                <div className="xl:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Medication name</label>
                  <MedicationNameCombobox
                    id={`import-medication-name-${index}`}
                    value={row.name}
                    onChange={(name) => setRow(index, { name })}
                    disabled={importState.isLoading}
                    className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm outline-none ring-[#7BAE8A]/30 focus:border-[#7BAE8A] focus:ring-2"
                  />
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
                <div>
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Refills remaining</label>
                  <input type="number" min={0} max={99} value={row.refillsRemaining} onChange={(event) => setRow(index, { refillsRemaining: event.target.value })} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div className="xl:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Uses</label>
                  <textarea value={row.uses} onChange={(event) => setRow(index, { uses: event.target.value })} rows={3} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div className="xl:col-span-2">
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Side effects</label>
                  <textarea value={row.sideEffects} onChange={(event) => setRow(index, { sideEffects: event.target.value })} rows={3} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <div className="xl:col-span-4">
                  <label className="mb-1 block text-sm font-medium text-[#2d4a38]">Notes</label>
                  <textarea value={row.notes} onChange={(event) => setRow(index, { notes: event.target.value })} rows={3} className="w-full rounded-lg border border-[#7BAE8A]/40 bg-white px-3 py-2.5 text-sm text-[#1a2e22] shadow-sm" />
                </div>
                <label className="flex items-center gap-2 text-sm font-medium text-[#2d4a38]">
                  <input type="checkbox" checked={row.isActive} onChange={(event) => setRow(index, { isActive: event.target.checked })} />
                  Active medication
                </label>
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
      ) : null}
    </div>
  );
}
