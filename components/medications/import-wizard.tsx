"use client";

import Papa from "papaparse";
import { importMedications, type ImportMedicationInput } from "@/app/actions/medication";
import { MedicationNameInput } from "@/components/medications/medication-name-input";
import Link from "next/link";
import { useMemo, useRef, useState, useTransition } from "react";

type Method = "csv" | "manual";
type Step = 1 | 2 | 3 | 4;
type FrequencyOption =
  | "Once daily"
  | "Twice daily"
  | "Three times daily"
  | "Four times daily"
  | "Every morning"
  | "Every evening"
  | "Every night"
  | "As needed"
  | "Weekly"
  | "Other";

type ExistingMedication = {
  id: string;
  name: string;
};

type DraftMedication = {
  name: string;
  dosage: string;
  frequency: string;
  prescribingDoctor: string;
  pharmacy: string;
  refillDate: string;
  notes: string;
};

type Props = {
  profileId: string;
  profileName: string;
  existingActiveMedications: ExistingMedication[];
};

type ReviewStatus = "ready" | "needs-review" | "duplicate" | "error";

type ReviewRow = {
  index: number;
  row: DraftMedication;
  status: ReviewStatus;
  duplicateOf?: string;
  issues: string[];
};

const STEP_LABELS = ["Choose method", "Add medications", "Review & confirm", "Done"] as const;
const FREQUENCY_OPTIONS: FrequencyOption[] = [
  "Once daily",
  "Twice daily",
  "Three times daily",
  "Four times daily",
  "Every morning",
  "Every evening",
  "Every night",
  "As needed",
  "Weekly",
  "Other",
];

const STATUS_STYLE: Record<ReviewStatus, string> = {
  ready: "bg-[#EBF4EE] text-[#4A7A5C]",
  "needs-review": "bg-[#FDF4E3] text-[#854F0B]",
  duplicate: "bg-[#FCEBEB] text-[#A32D2D]",
  error: "bg-[#FCEBEB] text-[#A32D2D]",
};

const CSV_MATCHERS = {
  name: [
    "name",
    "medication",
    "drug",
    "med_name",
    "medication_name",
    "drug name",
    "medicine name",
    "medicine",
  ],
  dosage: ["dosage", "dose", "strength", "amount"],
  frequency: ["frequency", "freq", "schedule", "how_often", "instructions", "directions", "sig"],
  prescribingDoctor: ["doctor", "prescriber", "physician", "prescribing_doctor"],
  pharmacy: ["pharmacy", "drugstore"],
  refillDate: ["refill_date", "refill", "next_refill"],
  notes: ["notes", "instructions", "directions"],
} as const;

const EMPTY_ROW: DraftMedication = {
  name: "",
  dosage: "",
  frequency: "",
  prescribingDoctor: "",
  pharmacy: "",
  refillDate: "",
  notes: "",
};

function sanitize(value: unknown) {
  if (typeof value !== "string") return "";
  return value.trim();
}

function normalizeKey(value: string) {
  return value.toLowerCase().replace(/[\s_-]+/g, " ").trim();
}

function inferMapping(headers: string[]) {
  const normalized = headers.map((h) => ({ raw: h, normalized: normalizeKey(h) }));
  const result: Partial<Record<keyof typeof CSV_MATCHERS, string>> = {};
  (Object.keys(CSV_MATCHERS) as Array<keyof typeof CSV_MATCHERS>).forEach((field) => {
    const words = CSV_MATCHERS[field];
    const match = normalized.find((h) =>
      words.some((w) => {
        const nw = normalizeKey(w);
        return h.normalized === nw || h.normalized.includes(nw) || nw.includes(h.normalized);
      }),
    );
    if (match) result[field] = match.raw;
  });
  return result;
}

function statusLabel(status: ReviewStatus) {
  if (status === "ready") return "Ready";
  if (status === "needs-review") return "Needs review";
  if (status === "duplicate") return "Duplicate";
  return "Error";
}

export function MedicationImportWizard({ profileId, profileName, existingActiveMedications }: Props) {
  const [step, setStep] = useState<Step>(1);
  const [method, setMethod] = useState<Method>("manual");
  const [manualRows, setManualRows] = useState<DraftMedication[]>([{ ...EMPTY_ROW }]);
  const [csvRows, setCsvRows] = useState<DraftMedication[]>([]);
  const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
  const [csvSourceRows, setCsvSourceRows] = useState<Record<string, string>[]>([]);
  const [mapping, setMapping] = useState<Partial<Record<keyof typeof CSV_MATCHERS, string>>>({});
  const [csvError, setCsvError] = useState<string | null>(null);
  const [csvFileSizeBytes, setCsvFileSizeBytes] = useState<number | null>(null);
  const [reviewRows, setReviewRows] = useState<ReviewRow[]>([]);
  const [importResult, setImportResult] = useState<{
    imported: number;
    duplicates: number;
    needsReview: number;
    skippedErrors: number;
    firstNeedsReviewMedicationId?: string;
  } | null>(null);
  const [transitionError, setTransitionError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeSet = useMemo(
    () => new Set(existingActiveMedications.map((m) => m.name.trim().toLowerCase())),
    [existingActiveMedications],
  );

  const currentRows = method === "csv" ? csvRows : manualRows;
  const normalizedRows = useMemo(
    () =>
      currentRows.map((r) => ({
        ...r,
        name: r.name.trim(),
        dosage: r.dosage.trim(),
        frequency: r.frequency.trim(),
        prescribingDoctor: r.prescribingDoctor.trim(),
        pharmacy: r.pharmacy.trim(),
        refillDate: r.refillDate.trim(),
        notes: r.notes.trim(),
      })),
    [currentRows],
  );

  const summary = useMemo(() => {
    const rows = reviewRows;
    return {
      ready: rows.filter((r) => r.status === "ready").length,
      needsReview: rows.filter((r) => r.status === "needs-review").length,
      duplicate: rows.filter((r) => r.status === "duplicate").length,
      errors: rows.filter((r) => r.status === "error").length,
    };
  }, [reviewRows]);

  function onNextFromStep1() {
    setStep(2);
    setTransitionError(null);
  }

  function setManualRow(index: number, patch: Partial<DraftMedication>) {
    setManualRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }

  function addManualRow() {
    setManualRows((prev) => [...prev, { ...EMPTY_ROW }]);
  }

  function removeManualRow(index: number) {
    setManualRows((prev) => {
      if (prev.length === 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }

  function applyCsvMapping(rows: Record<string, string>[], fieldMapping: Partial<Record<keyof typeof CSV_MATCHERS, string>>) {
    const out = rows.map((row) => ({
      name: sanitize(row[fieldMapping.name ?? ""]),
      dosage: sanitize(row[fieldMapping.dosage ?? ""]),
      frequency: sanitize(row[fieldMapping.frequency ?? ""]),
      prescribingDoctor: sanitize(row[fieldMapping.prescribingDoctor ?? ""]),
      pharmacy: sanitize(row[fieldMapping.pharmacy ?? ""]),
      refillDate: sanitize(row[fieldMapping.refillDate ?? ""]),
      notes: sanitize(row[fieldMapping.notes ?? ""]),
    }));
    setCsvRows(out.filter((r) => Object.values(r).some(Boolean)));
  }

  const maxCsvBytes = 1024 * 1024;

  function parseCsv(file: File) {
    setCsvError(null);
    if (file.size > maxCsvBytes) {
      setCsvError("CSV file exceeds 1MB maximum.");
      setCsvFileSizeBytes(null);
      return;
    }
    setCsvFileSizeBytes(file.size);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: "greedy",
      complete: (res) => {
        if (res.errors.length > 0) {
          setCsvError("We could not read that CSV. Please check the format and try again.");
          return;
        }
        const rows = (res.data ?? []).map((row) => {
          const normalized: Record<string, string> = {};
          Object.keys(row).forEach((key) => {
            normalized[key] = sanitize(row[key]);
          });
          return normalized;
        });
        const headers = (res.meta.fields ?? []).map((h) => h.trim()).filter(Boolean);
        setCsvHeaders(headers);
        setCsvSourceRows(rows);
        const guessed = inferMapping(headers);
        setMapping(guessed);
        applyCsvMapping(rows, guessed);
      },
      error: () => {
        setCsvError("The CSV file appears malformed. Please try another export.");
      },
    });
  }

  function onDropCsv(e: React.DragEvent<HTMLDivElement>) {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".csv")) {
      setCsvError("Please upload a .csv file.");
      return;
    }
    parseCsv(file);
  }

  function downloadTemplate() {
    const csv =
      "medication_name,dosage,frequency,prescribing_doctor,pharmacy,refill_date,notes\n" +
      "Metformin,500mg,Twice daily,Dr. Smith,CVS Pharmacy,2026-06-01,Take with food\n";
    const url = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    const a = document.createElement("a");
    a.href = url;
    a.download = "kincare-medication-template.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function buildReviewRows() {
    const rows = normalizedRows.slice(0, 500);
    const review: ReviewRow[] = rows.map((row, index) => {
      const issues: string[] = [];
      if (!row.name) issues.push("Missing medication name");
      if (!row.dosage) issues.push("Missing dosage");
      if (!row.frequency) issues.push("Missing frequency");
      const duplicateOf = row.name && activeSet.has(row.name.toLowerCase()) ? row.name : undefined;
      let status: ReviewStatus = "ready";
      if (!row.name) status = "error";
      else if (duplicateOf) status = "duplicate";
      else if (!row.dosage || !row.frequency) status = "needs-review";
      return { index, row: { ...row }, status, duplicateOf, issues };
    });
    setReviewRows(review);
    setStep(3);
  }

  function updateReviewRow(index: number, patch: Partial<DraftMedication>) {
    setReviewRows((prev) =>
      prev.map((r, i) => {
        if (i !== index) return r;
        const updated = { ...r.row, ...patch };
        const issues: string[] = [];
        if (!updated.name.trim()) issues.push("Missing medication name");
        if (!updated.dosage.trim()) issues.push("Missing dosage");
        if (!updated.frequency.trim()) issues.push("Missing frequency");
        const duplicateOf = updated.name.trim() && activeSet.has(updated.name.trim().toLowerCase()) ? updated.name.trim() : undefined;
        let status: ReviewStatus = "ready";
        if (!updated.name.trim()) status = "error";
        else if (duplicateOf) status = "duplicate";
        else if (!updated.dosage.trim() || !updated.frequency.trim()) status = "needs-review";
        return { ...r, row: updated, status, duplicateOf, issues };
      }),
    );
  }

  function runImport() {
    const importable = reviewRows.filter((r) => r.status === "ready" || r.status === "needs-review");
    if (importable.length === 0) return;
    setTransitionError(null);
    startTransition(async () => {
      const payload: ImportMedicationInput[] = importable.map((r) => ({
        name: r.row.name.trim(),
        dosage: r.row.dosage.trim() || null,
        frequency: r.row.frequency.trim() || null,
        prescribingDoctor: r.row.prescribingDoctor.trim() || null,
        pharmacy: r.row.pharmacy.trim() || null,
        refillDate: r.row.refillDate.trim() || null,
        notes: r.row.notes.trim() || null,
        needsReview: r.status === "needs-review",
      }));
      const result = await importMedications(
        profileId,
        payload,
        method === "csv" && csvFileSizeBytes != null
          ? { csvSizeBytes: csvFileSizeBytes }
          : undefined,
      );
      if (result.errors.length > 0) {
        setTransitionError(result.errors[0] ?? "Could not import medications.");
        return;
      }
      setImportResult({
        imported: result.imported,
        duplicates: reviewRows.filter((r) => r.status === "duplicate").length,
        needsReview: reviewRows.filter((r) => r.status === "needs-review").length,
        skippedErrors: reviewRows.filter((r) => r.status === "error").length,
        firstNeedsReviewMedicationId: result.firstNeedsReviewMedicationId,
      });
      setStep(4);
    });
  }

  const tooManyRows = normalizedRows.length > 500;

  return (
    <div className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm sm:p-8">
      <Progress current={step} />

      {step === 1 ? (
        <StepOne
          method={method}
          onSelect={(m) => {
            setMethod(m);
            if (m === "manual") setCsvFileSizeBytes(null);
          }}
          onContinue={onNextFromStep1}
        />
      ) : null}

      {step === 2 ? (
        <div className="mt-8 space-y-6">
          <header>
            <h2 className="font-display text-2xl text-[#1A2E22]">Add medications</h2>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              Importing for <span className="font-semibold text-[#1A2E22]">{profileName}</span>.
            </p>
          </header>

          {method === "csv" ? (
            <>
              <CsvDropZone
                onDrop={onDropCsv}
                onBrowse={() => fileInputRef.current?.click()}
                onTemplate={downloadTemplate}
                error={csvError}
              />
              <input
                ref={fileInputRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  parseCsv(f);
                }}
              />
              {csvHeaders.length > 0 ? (
                <ColumnMapping
                  headers={csvHeaders}
                  mapping={mapping}
                  onChange={(field, value) => {
                    const next = { ...mapping, [field]: value || undefined };
                    setMapping(next);
                    applyCsvMapping(csvSourceRows, next);
                  }}
                />
              ) : null}
              {csvRows.length > 0 ? <CsvPreview rows={csvRows} /> : null}
              <ManualRows rows={manualRows} setRow={setManualRow} addRow={addManualRow} removeRow={removeManualRow} />
            </>
          ) : (
            <ManualRows rows={manualRows} setRow={setManualRow} addRow={addManualRow} removeRow={removeManualRow} />
          )}

          {tooManyRows ? (
            <p className="rounded-xl border border-[#c45c4a]/35 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
              You can import up to 500 medications at once.
            </p>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setStep(1)}
              className="rounded-full border border-[#E8E0D8] px-4 py-2 text-sm font-semibold text-[#5C6D5F]"
            >
              Back
            </button>
            <button
              type="button"
              disabled={tooManyRows || normalizedRows.length === 0}
              onClick={buildReviewRows}
              className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              Continue to review
            </button>
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="mt-8 space-y-5">
          <h2 className="font-display text-2xl text-[#1A2E22]">Review &amp; confirm</h2>
          <SummaryCards ready={summary.ready} needsReview={summary.needsReview} duplicates={summary.duplicate} errors={summary.errors} />

          <div className="overflow-x-auto rounded-2xl border border-[#E8E0D8]">
            <table className="w-full min-w-[740px] text-sm">
              <thead className="bg-[#EBF4EE] text-left">
                <tr>
                  <th className="px-3 py-2 font-semibold text-[#1A2E22]">Status</th>
                  <th className="px-3 py-2 font-semibold text-[#1A2E22]">Medication</th>
                  <th className="px-3 py-2 font-semibold text-[#1A2E22]">Dosage</th>
                  <th className="px-3 py-2 font-semibold text-[#1A2E22]">Frequency</th>
                  <th className="px-3 py-2 font-semibold text-[#1A2E22]">Status</th>
                </tr>
              </thead>
              <tbody>
                {reviewRows.map((r, i) => (
                  <tr key={`${r.row.name}-${i}`} className={i % 2 ? "bg-[#FAFAF9]" : "bg-white"}>
                    <td className="px-3 py-2 align-top">{r.status === "ready" ? "✓" : r.status === "needs-review" ? "!" : "×"}</td>
                    <td className="px-3 py-2 align-top text-[#1A2E22]">
                      {r.status === "needs-review" || r.status === "error" ? (
                        <input
                          value={r.row.name}
                          onChange={(e) => updateReviewRow(i, { name: e.target.value })}
                          className="w-full rounded-lg border border-[#E8E0D8] px-2 py-1"
                        />
                      ) : (
                        <span className="font-medium">{r.row.name || "—"}</span>
                      )}
                      {r.duplicateOf ? (
                        <p className="mt-1 text-xs text-[#A32D2D]">Matches existing: {r.duplicateOf}</p>
                      ) : null}
                      {r.issues.length > 0 && r.status !== "duplicate" ? (
                        <ul className="mt-1 space-y-0.5">
                          {r.issues.map((issue) => (
                            <li key={issue} className="text-xs text-[#A32D2D]">
                              · {issue}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {r.status === "needs-review" ? (
                        <input
                          value={r.row.dosage}
                          onChange={(e) => updateReviewRow(i, { dosage: e.target.value })}
                          className="w-full rounded-lg border border-[#E8E0D8] px-2 py-1"
                          placeholder="e.g. 500mg"
                        />
                      ) : (
                        r.row.dosage || "—"
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      {r.status === "needs-review" ? (
                        <select
                          value={r.row.frequency}
                          onChange={(e) => updateReviewRow(i, { frequency: e.target.value })}
                          className="w-full rounded-lg border border-[#E8E0D8] px-2 py-1"
                        >
                          <option value="">Select frequency</option>
                          {FREQUENCY_OPTIONS.map((o) => (
                            <option key={o} value={o}>
                              {o}
                            </option>
                          ))}
                        </select>
                      ) : (
                        r.row.frequency || "—"
                      )}
                    </td>
                    <td className="px-3 py-2 align-top">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[r.status]}`}>
                        {statusLabel(r.status)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <p className="rounded-xl border border-[#F2A97E]/45 bg-[#FDF0E8] px-4 py-3 text-sm text-[#8b4a24]">
            Duplicates will be skipped. Medications marked Needs Review will be imported with a flag for you to complete later.
          </p>

          {transitionError ? (
            <p className="rounded-xl border border-[#c45c4a]/35 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">{transitionError}</p>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setStep(2)}
              className="rounded-full border border-[#E8E0D8] px-4 py-2 text-sm font-semibold text-[#5C6D5F]"
            >
              Back
            </button>
            <button
              type="button"
              onClick={runImport}
              disabled={isPending || summary.ready + summary.needsReview === 0}
              className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {isPending
                ? "Importing..."
                : `Import ${summary.ready + summary.needsReview} medications →`}
            </button>
          </div>
        </div>
      ) : null}

      {step === 4 && importResult ? (
        <div className="mt-10 space-y-6">
          <div className="flex items-center gap-4">
            <span className="onboarding-checkmark relative inline-flex h-12 w-12 rounded-full border border-[#7BAE8A]/45 bg-[#EBF4EE]" />
            <div>
              <h2 className="font-display text-2xl text-[#1A2E22]">Import complete</h2>
              <p className="text-sm text-[#5C6D5F]">{importResult.imported} medications imported successfully</p>
            </div>
          </div>

          <SummaryCards
            ready={importResult.imported}
            needsReview={importResult.needsReview}
            duplicates={importResult.duplicates}
            errors={importResult.skippedErrors}
          />

          {importResult.needsReview > 0 ? (
            <div className="rounded-xl border border-[#F2A97E]/45 bg-[#FDF0E8] p-4 text-sm text-[#8b4a24]">
              These medications were imported but need additional details.
            </div>
          ) : null}

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/medications?profileId=${encodeURIComponent(profileId)}`}
              className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white"
            >
              View all medications
            </Link>
            <Link
              href={
                importResult.firstNeedsReviewMedicationId
                  ? `/medications/${encodeURIComponent(importResult.firstNeedsReviewMedicationId)}`
                  : `/medications?profileId=${encodeURIComponent(profileId)}`
              }
              className="rounded-full border border-[#7BAE8A] bg-white px-5 py-2 text-sm font-semibold text-[#45785A]"
            >
              Complete missing details
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Progress({ current }: { current: Step }) {
  return (
    <ol className="grid grid-cols-4 gap-2">
      {STEP_LABELS.map((label, idx) => {
        const n = (idx + 1) as Step;
        const done = n < current;
        const active = n === current;
        return (
          <li key={label} className="flex items-center gap-2">
            <span
              className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                done
                  ? "bg-[#7BAE8A] text-white"
                  : active
                    ? "border-2 border-[#7BAE8A] bg-white text-[#4A7A5C]"
                    : "border border-[#D7D7D7] bg-[#F5F5F5] text-[#9A9A9A]"
              }`}
            >
              {idx + 1}
            </span>
            <span className="hidden text-xs text-[#5C6D5F] sm:inline">{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function StepOne({
  method,
  onSelect,
  onContinue,
}: {
  method: Method;
  onSelect: (m: Method) => void;
  onContinue: () => void;
}) {
  return (
    <div className="mt-8 space-y-5">
      <h2 className="font-display text-2xl text-[#1A2E22]">Choose import method</h2>
      <div className="grid gap-3 md:grid-cols-3">
        <MethodCard
          title="Upload CSV"
          description="From Medisafe, CareZone export, or any spreadsheet"
          selected={method === "csv"}
          icon="doc"
          onClick={() => onSelect("csv")}
        />
        <MethodCard
          title="Scan bottle"
          description="Photo of prescription label"
          selected={false}
          disabled
          badge="Coming soon"
          icon="camera"
        />
        <MethodCard
          title="Type manually"
          description="Enter each medication"
          selected={method === "manual"}
          icon="pencil"
          onClick={() => onSelect("manual")}
        />
      </div>
      <button
        type="button"
        onClick={onContinue}
        className="rounded-full bg-[#7BAE8A] px-5 py-2 text-sm font-semibold text-white"
      >
        Continue
      </button>
    </div>
  );
}

function MethodCard({
  title,
  description,
  selected,
  disabled,
  badge,
  onClick,
  icon,
}: {
  title: string;
  description: string;
  selected: boolean;
  disabled?: boolean;
  badge?: string;
  onClick?: () => void;
  icon: "doc" | "camera" | "pencil";
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={`rounded-2xl border p-4 text-left transition-colors ${
        selected
          ? "border-[#7BAE8A] bg-[#EBF4EE]"
          : disabled
            ? "border-[#E8E0D8] bg-[#F8F8F8] opacity-70"
            : "border-[#E8E0D8] bg-white hover:border-[#7BAE8A]/45"
      }`}
    >
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3EEE8] text-[#4A7A5C]">
          {icon === "doc" ? "📄" : icon === "camera" ? "📷" : "✏️"}
        </span>
        {badge ? <span className="rounded-full bg-[#FDF0E8] px-2 py-0.5 text-[10px] font-semibold text-[#8b4a24]">{badge}</span> : null}
      </div>
      <p className="font-display text-lg text-[#1A2E22]">{title}</p>
      <p className="mt-1 text-sm text-[#5C6D5F]">{description}</p>
    </button>
  );
}

function CsvDropZone({
  onDrop,
  onBrowse,
  onTemplate,
  error,
}: {
  onDrop: (e: React.DragEvent<HTMLDivElement>) => void;
  onBrowse: () => void;
  onTemplate: () => void;
  error: string | null;
}) {
  return (
    <div>
      <div
        onDrop={onDrop}
        onDragOver={(e) => e.preventDefault()}
        className="rounded-2xl border-2 border-dashed border-[#D8CFC5] bg-[#F3EEE8] p-8 text-center"
      >
        <p className="text-2xl" aria-hidden>
          ⬆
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

      <details className="mt-4 rounded-xl border border-[#E8E0D8] bg-white/70 p-3">
        <summary className="cursor-pointer list-none text-sm font-medium text-[#5C6D5F] [&::-webkit-details-marker]:hidden">
          <span className="inline-flex items-center gap-1.5">
            Accepted CSV formats
            <span aria-hidden>↓</span>
          </span>
        </summary>

        <div className="mt-3 space-y-4 text-xs text-[#5C6D5F]">
          <FormatExample
            title="1) Medisafe export format example"
            headers={["Drug Name", "Dose", "Frequency", "Instructions", "Doctor", "Pharmacy"]}
            row={["Metformin", "500mg", "Twice daily", "Take with food", "Dr. Smith", "CVS Pharmacy"]}
          />

          <FormatExample
            title="2) Generic spreadsheet format example"
            headers={["medication", "dosage", "schedule", "prescriber", "drugstore", "notes"]}
            row={["Lisinopril", "10mg", "Once daily", "Dr. Lee", "Walgreens", "Morning dose"]}
          />

          <FormatExample
            title="3) KinCare template format example"
            headers={[
              "medication_name",
              "dosage",
              "frequency",
              "prescribing_doctor",
              "pharmacy",
              "refill_date",
              "notes",
            ]}
            row={[
              "Metformin",
              "500mg",
              "Twice daily",
              "Dr. Smith",
              "CVS Pharmacy",
              "2026-06-01",
              "Take with food",
            ]}
          />
        </div>
      </details>
    </div>
  );
}

function FormatExample({
  title,
  headers,
  row,
}: {
  title: string;
  headers: string[];
  row: string[];
}) {
  return (
    <div>
      <p className="mb-1 font-semibold text-[#1A2E22]">{title}</p>
      <div className="overflow-x-auto rounded-lg border border-[#E8E0D8] bg-white">
        <table className="w-full min-w-[560px] border-collapse text-left">
          <thead className="bg-[#FAFAF9]">
            <tr>
              {headers.map((h) => (
                <th key={h} className="border-b border-[#E8E0D8] px-2 py-1 font-semibold text-[#5C6D5F]">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              {row.map((cell, idx) => (
                <td key={`${cell}-${idx}`} className="px-2 py-1 text-[#5C6D5F]">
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

function ColumnMapping({
  headers,
  mapping,
  onChange,
}: {
  headers: string[];
  mapping: Partial<Record<keyof typeof CSV_MATCHERS, string>>;
  onChange: (field: keyof typeof CSV_MATCHERS, value: string) => void;
}) {
  const fields: Array<{ key: keyof typeof CSV_MATCHERS; label: string; required?: boolean }> = [
    { key: "name", label: "Which column is the medication name?", required: true },
    { key: "dosage", label: "Which column is dosage?" },
    { key: "frequency", label: "Which column is frequency?" },
    { key: "prescribingDoctor", label: "Which column is doctor?" },
    { key: "pharmacy", label: "Which column is pharmacy?" },
    { key: "refillDate", label: "Which column is refill date?" },
    { key: "notes", label: "Which column is notes?" },
  ];
  return (
    <div className="rounded-2xl border border-[#E8E0D8] bg-white p-4">
      <h3 className="font-display text-lg text-[#1A2E22]">Column mapping</h3>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {fields.map((field) => (
          <label key={field.key} className="text-sm text-[#5C6D5F]">
            {field.label} {field.required ? <span className="text-[#A32D2D]">*</span> : null}
            <select
              value={mapping[field.key] ?? ""}
              onChange={(e) => onChange(field.key, e.target.value)}
              className="mt-1 w-full rounded-lg border border-[#E8E0D8] px-2 py-2 text-sm text-[#1A2E22]"
            >
              <option value="">Not mapped</option>
              {headers.map((h) => (
                <option key={h} value={h}>
                  {h}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
    </div>
  );
}

function CsvPreview({ rows }: { rows: DraftMedication[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[#E8E0D8]">
      <table className="w-full min-w-[700px] text-sm">
        <thead className="bg-[#EBF4EE] text-left">
          <tr>
            <th className="px-3 py-2 font-semibold text-[#1A2E22]">Medication</th>
            <th className="px-3 py-2 font-semibold text-[#1A2E22]">Dosage</th>
            <th className="px-3 py-2 font-semibold text-[#1A2E22]">Frequency</th>
            <th className="px-3 py-2 font-semibold text-[#1A2E22]">Doctor</th>
            <th className="px-3 py-2 font-semibold text-[#1A2E22]">Pharmacy</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 8).map((row, i) => (
            <tr key={`${row.name}-${i}`} className={i % 2 ? "bg-[#FAFAF9]" : "bg-white"}>
              <td className="px-3 py-2">{row.name || "—"}</td>
              <td className="px-3 py-2">{row.dosage || "—"}</td>
              <td className="px-3 py-2">{row.frequency || "—"}</td>
              <td className="px-3 py-2">{row.prescribingDoctor || "—"}</td>
              <td className="px-3 py-2">{row.pharmacy || "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {rows.length > 8 ? <p className="px-3 py-2 text-xs text-[#8A9A8D]">Showing first 8 rows of {rows.length}.</p> : null}
    </div>
  );
}

function ManualRows({
  rows,
  setRow,
  addRow,
  removeRow,
}: {
  rows: DraftMedication[];
  setRow: (index: number, patch: Partial<DraftMedication>) => void;
  addRow: () => void;
  removeRow: (index: number) => void;
}) {
  return (
    <div className="space-y-3">
      {rows.map((row, i) => (
        <div key={i} className="rounded-xl border border-[#E8E0D8] bg-white p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm text-[#5C6D5F]">Medication name</label>
              <MedicationNameInput
                name={row.name}
                onChange={(value) => setRow(i, { name: value })}
                className="w-full rounded-lg border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
              />
            </div>
            <label className="text-sm text-[#5C6D5F]">
              Dosage
              <input
                value={row.dosage}
                onChange={(e) => setRow(i, { dosage: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
                placeholder="500mg"
              />
            </label>
            <label className="text-sm text-[#5C6D5F]">
              Frequency
              <select
                value={FREQUENCY_OPTIONS.includes(row.frequency as FrequencyOption) ? row.frequency : row.frequency ? "Other" : ""}
                onChange={(e) => {
                  const value = e.target.value;
                  setRow(i, { frequency: value === "Other" ? row.frequency : value });
                }}
                className="mt-1 w-full rounded-lg border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
              >
                <option value="">Select</option>
                {FREQUENCY_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="text-sm text-[#5C6D5F]">
              Prescribing doctor
              <input
                value={row.prescribingDoctor}
                onChange={(e) => setRow(i, { prescribingDoctor: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
              />
            </label>
            <label className="text-sm text-[#5C6D5F]">
              Pharmacy
              <input
                value={row.pharmacy}
                onChange={(e) => setRow(i, { pharmacy: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
              />
            </label>
            <label className="text-sm text-[#5C6D5F]">
              Refill date
              <input
                type="date"
                value={row.refillDate}
                onChange={(e) => setRow(i, { refillDate: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
              />
            </label>
            <label className="text-sm text-[#5C6D5F]">
              Notes
              <input
                value={row.notes}
                onChange={(e) => setRow(i, { notes: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
              />
            </label>
          </div>
          <div className="mt-3 text-right">
            <button type="button" onClick={() => removeRow(i)} className="text-sm font-semibold text-[#A32D2D]">
              × Remove row
            </button>
          </div>
        </div>
      ))}
      <button type="button" onClick={addRow} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A]">
        Add another medication
      </button>
    </div>
  );
}

function SummaryCards({
  ready,
  needsReview,
  duplicates,
  errors,
}: {
  ready: number;
  needsReview: number;
  duplicates: number;
  errors?: number;
}) {
  return (
    <div className={`grid gap-3 ${(errors ?? 0) > 0 ? "sm:grid-cols-4" : "sm:grid-cols-3"}`}>
      <div className="rounded-xl border border-[#7BAE8A]/35 bg-[#EBF4EE] p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#4A7A5C]">{ready} Ready to import</p>
      </div>
      <div className="rounded-xl border border-[#E8D4A8] bg-[#FDF4E3] p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#854F0B]">{needsReview} Needs review</p>
      </div>
      <div className="rounded-xl border border-[#E8B8B8] bg-[#FCEBEB] p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#A32D2D]">{duplicates} Duplicates — will skip</p>
      </div>
      {(errors ?? 0) > 0 ? (
        <div className="rounded-xl border border-[#E8B8B8] bg-[#FCEBEB] p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#A32D2D]">{errors} Errors — no name found</p>
        </div>
      ) : null}
    </div>
  );
}
