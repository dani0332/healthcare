"use client";

import { deleteVital, logVital } from "@/app/actions/vitals";
import { EmptyVitals } from "@/components/empty-states/EmptyVitals";
import { BloodPressureForm } from "@/components/vitals/blood-pressure-form";
import { BloodSugarForm } from "@/components/vitals/blood-sugar-form";
import { VitalsLineChart, type ChartPoint } from "@/components/vitals/vitals-line-chart";
import { BP_COLORS, BS_COLORS } from "@/lib/health/vitals-classify";
import {
  bpStats,
  bpTrend,
  bsStatsMg,
  bsTrend,
  decorateBp,
  decorateBs,
  filterSince,
  type VitalRow,
} from "@/lib/health/vitals-stats";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";

type Tab = "bp" | "bs";

type Props = {
  profileId: string;
  profileName: string;
  vitals: VitalRow[];
  currentUserId: string;
  emptyMessage: string;
  isSelf?: boolean;
  firstName?: string;
};

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function openPrintableHtml(title: string, innerHtml: string) {
  const w = window.open("", "_blank", "noopener,noreferrer,width=900,height=1100");
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html><head><title>${title}</title>
  <style>
    body{font-family:system-ui,sans-serif;padding:24px;color:#1a2e22;}
    h1{font-size:22px;} table{width:100%;border-collapse:collapse;margin-top:16px;font-size:13px;}
    th,td{border:1px solid #e8e0d8;padding:8px;text-align:left;}
    th{background:#f3eee8;}
    @media print{body{padding:12px}}
  </style></head><body>${innerHtml}</body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

export function VitalsPageClient({
  profileId,
  profileName,
  vitals,
  currentUserId,
  emptyMessage,
  isSelf = true,
  firstName = "your loved one",
}: Props) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>("bp");
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreModalOpen, setMoreModalOpen] = useState(false);
  const formAnchorRef = useRef<HTMLDivElement | null>(null);
  const [moreType, setMoreType] = useState<"weight" | "temperature" | "spo2">("weight");
  const [moreValue, setMoreValue] = useState("");
  const [moreNotes, setMoreNotes] = useState("");
  const [moreWhen, setMoreWhen] = useState(() => {
    const d = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  });
  const [pending, startTransition] = useTransition();
  const moreModalRef = useRef<HTMLDivElement | null>(null);
  const previousModalFocusRef = useRef<HTMLElement | null>(null);

  const bpRows = useMemo(
    () => vitals.filter((v) => v.vital_type === "blood_pressure").sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime()),
    [vitals],
  );
  const bsRows = useMemo(
    () => vitals.filter((v) => v.vital_type === "blood_sugar").sort((a, b) => new Date(b.measured_at).getTime() - new Date(a.measured_at).getTime()),
    [vitals],
  );

  const last30Bp = useMemo(() => filterSince(bpRows, new Date(Date.now() - 30 * 86400000).toISOString()).slice(0, 30).reverse(), [bpRows]);
  const last30Bs = useMemo(() => filterSince(bsRows, new Date(Date.now() - 30 * 86400000).toISOString()).slice(0, 30).reverse(), [bsRows]);

  const bpChartPoints: ChartPoint[] = useMemo(() => {
    return last30Bp.map((r) => {
      const s = r.systolic ?? 0;
      const d = r.diastolic ?? 0;
      const dec = decorateBp(r);
      return {
        id: r.id,
        x: 0,
        y: s,
        color: BP_COLORS[dec.bucket],
        xLabel: new Date(r.measured_at).toLocaleDateString(undefined, { month: "numeric", day: "numeric" }),
        tooltip: `${s}/${d} mmHg · ${dec.label}`,
      };
    });
  }, [last30Bp]);

  const bsChartPoints: ChartPoint[] = useMemo(() => {
    return last30Bs.map((r) => {
      const v = r.blood_sugar_value ?? 0;
      const u = r.blood_sugar_unit ?? "mg/dL";
      const dec = decorateBs(r);
      return {
        id: r.id,
        x: 0,
        y: v,
        color: BS_COLORS[dec.bucket],
        xLabel: new Date(r.measured_at).toLocaleDateString(undefined, { month: "numeric", day: "numeric" }),
        tooltip: `${v} ${u} · ${dec.label}`,
      };
    });
  }, [last30Bs]);

  const bpYBounds = useMemo(() => {
    if (bpChartPoints.length === 0) return { min: 90, max: 160 };
    const ys = bpChartPoints.map((p) => p.y);
    const pad = 8;
    return { min: Math.max(60, Math.min(...ys) - pad), max: Math.min(220, Math.max(...ys) + pad) };
  }, [bpChartPoints]);

  const bsYBounds = useMemo(() => {
    if (bsChartPoints.length === 0) return { min: 60, max: 200 };
    const ys = bsChartPoints.map((p) => p.y);
    const pad = 10;
    return { min: Math.max(40, Math.min(...ys) - pad), max: Math.min(400, Math.max(...ys) + pad) };
  }, [bsChartPoints]);

  const bp7 = bpStats(filterSince(bpRows, new Date(Date.now() - 7 * 86400000).toISOString()));
  const bp30 = bpStats(filterSince(bpRows, new Date(Date.now() - 30 * 86400000).toISOString()));
  const bs7 = bsStatsMg(filterSince(bsRows, new Date(Date.now() - 7 * 86400000).toISOString()));
  const bs30 = bsStatsMg(filterSince(bsRows, new Date(Date.now() - 30 * 86400000).toISOString()));

  const who = (loggedBy: string | null, loggedByName: string | null) => {
    if (loggedBy && loggedBy === currentUserId) return "You";
    if (loggedByName?.trim()) return loggedByName.trim();
    return "Caregiver";
  };

  function handleDelete(id: string) {
    if (!confirm("Delete this reading?")) return;
    startTransition(async () => {
      await deleteVital(id);
      router.refresh();
    });
  }

  function sharePrint() {
    const rows = tab === "bp" ? last30Bp.slice().reverse() : last30Bs.slice().reverse();
    const head = tab === "bp" ? "<tr><th>When</th><th>Reading</th><th>HR</th><th>Notes</th></tr>" : "<tr><th>When</th><th>Value</th><th>Context</th><th>Notes</th></tr>";
    const body = rows
      .map((r) => {
        if (tab === "bp") {
          return `<tr><td>${formatWhen(r.measured_at)}</td><td>${r.systolic}/${r.diastolic}</td><td>${r.heart_rate ?? "—"}</td><td>${(r.notes ?? "").replace(/</g, "")}</td></tr>`;
        }
        return `<tr><td>${formatWhen(r.measured_at)}</td><td>${r.blood_sugar_value} ${r.blood_sugar_unit ?? ""}</td><td>${r.blood_sugar_context ?? ""}</td><td>${(r.notes ?? "").replace(/</g, "")}</td></tr>`;
      })
      .join("");
    openPrintableHtml(
      "Vitals report",
      `<h1>${profileName} — last 30 readings (${tab === "bp" ? "Blood pressure" : "Blood sugar"})</h1>
      <p>For reference only. Consult your doctor for medical advice.</p>
      <table><thead>${head}</thead><tbody>${body}</tbody></table>`,
    );
  }

  function submitMore(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const res = await logVital({
        profileId,
        vitalType: moreType,
        measuredAt: new Date(moreWhen).toISOString(),
        notes: moreNotes,
        genericValue: moreValue,
      });
      if (!res.error) {
        setMoreModalOpen(false);
        setMoreValue("");
        setMoreNotes("");
        router.refresh();
      }
    });
  }

  const empty = tab === "bp" ? bpRows.length === 0 : bsRows.length === 0;

  useEffect(() => {
    if (!moreModalOpen) {
      previousModalFocusRef.current?.focus();
      return;
    }
    previousModalFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const modal = moreModalRef.current;
    if (!modal) return;
    const focusable = modal.querySelectorAll<HTMLElement>(
      'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
    );
    focusable[0]?.focus();

    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") {
        setMoreModalOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!first || !last) return;
      if (e.shiftKey) {
        if (document.activeElement === first) {
          e.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    modal.addEventListener("keydown", handleKeyDown);
    return () => modal.removeEventListener("keydown", handleKeyDown);
  }, [moreModalOpen]);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center gap-3">
        <div className="inline-flex rounded-full border border-[#E8E0D8] bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setTab("bp")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "bp" ? "bg-[#7BAE8A] text-white" : "text-[#5C6D5F]"
            }`}
          >
            Blood pressure
          </button>
          <button
            type="button"
            onClick={() => setTab("bs")}
            className={`rounded-full px-4 py-2 text-sm font-semibold transition-colors ${
              tab === "bs" ? "bg-[#7BAE8A] text-white" : "text-[#5C6D5F]"
            }`}
          >
            Blood sugar
          </button>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#45785A]"
          >
            More vitals ▾
          </button>
          {moreOpen ? (
            <div className="absolute right-0 z-20 mt-2 min-w-[200px] rounded-xl border border-[#E8E0D8] bg-white py-1 shadow-lg">
              <button type="button" className="block w-full px-4 py-2 text-left text-sm text-[#1A2E22] hover:bg-[#F3EEE8]" onClick={() => { setMoreType("weight"); setMoreOpen(false); setMoreModalOpen(true); }}>
                Weight
              </button>
              <button type="button" className="block w-full px-4 py-2 text-left text-sm text-[#1A2E22] hover:bg-[#F3EEE8]" onClick={() => { setMoreType("temperature"); setMoreOpen(false); setMoreModalOpen(true); }}>
                Temperature
              </button>
              <button type="button" className="block w-full px-4 py-2 text-left text-sm text-[#1A2E22] hover:bg-[#F3EEE8]" onClick={() => { setMoreType("spo2"); setMoreOpen(false); setMoreModalOpen(true); }}>
                Oxygen (SpO₂)
              </button>
            </div>
          ) : null}
        </div>
      </div>

      {moreModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center" role="dialog" aria-modal="true" aria-labelledby="more-vital-modal-title">
          <div ref={moreModalRef} className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <h3 id="more-vital-modal-title" className="font-display text-lg text-[#1A2E22]">Log {moreType === "weight" ? "weight" : moreType === "temperature" ? "temperature" : "oxygen saturation"}</h3>
            <form className="mt-4 space-y-3" onSubmit={submitMore}>
              <div>
                <label className="text-sm font-medium text-[#2d4a38]" htmlFor="more-vital-value">Value</label>
                <input
                  id="more-vital-value"
                  required
                  value={moreValue}
                  onChange={(e) => setMoreValue(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22] placeholder:text-[#8A9A8D]"
                  placeholder={moreType === "weight" ? "e.g. 162" : moreType === "temperature" ? "e.g. 98.6" : "e.g. 97"}
                />
              </div>
              <div>
                <label className="text-sm font-medium text-[#2d4a38]" htmlFor="more-vital-when">When</label>
                <input
                  id="more-vital-when"
                  type="datetime-local"
                  value={moreWhen}
                  onChange={(e) => setMoreWhen(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm text-[#1A2E22]"
                />
              </div>
              <div>
                <label className="text-sm font-medium text-[#2d4a38]" htmlFor="more-vital-notes">Notes</label>
                <textarea id="more-vital-notes" value={moreNotes} onChange={(e) => setMoreNotes(e.target.value)} rows={2} className="mt-1 w-full rounded-xl border border-[#E8E0D8] px-3 py-2 text-sm" />
              </div>
              <div className="flex gap-2 pt-2">
                <button type="button" className="flex-1 rounded-full border py-2 text-sm font-semibold" onClick={() => setMoreModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" disabled={pending} className="flex-1 rounded-full bg-[#7BAE8A] py-2 text-sm font-semibold text-white disabled:opacity-60">
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => formAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
          className="rounded-2xl bg-[#F2A97E] px-6 py-3 text-sm font-semibold text-white shadow-sm hover:opacity-95"
        >
          Log new reading
        </button>
        <button
          type="button"
          onClick={sharePrint}
          className="rounded-2xl border-2 border-[#7BAE8A] bg-white px-6 py-3 text-sm font-semibold text-[#45785A]"
        >
          Share with doctor (print)
        </button>
      </div>

      {empty ? (
        <EmptyVitals
          tab={tab}
          emptyMessage={emptyMessage}
          isSelf={isSelf}
          firstName={firstName}
          onLogClick={() => formAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })}
        />
      ) : null}

      {!empty && tab === "bp" ? (
        <>
          <VitalsLineChart
            points={bpChartPoints}
            yMin={bpYBounds.min}
            yMax={bpYBounds.max}
            bandLow={80}
            bandHigh={120}
            yLabel="Systolic (mmHg)"
          />
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Avg (7 days)" value={bp7 ? `${Math.round(bp7.avg)} sys` : "—"} />
            <StatCard label="Avg (30 days)" value={bp30 ? `${Math.round(bp30.avg)} sys` : "—"} />
            <StatCard label="Highest sys" value={bp30 ? String(Math.round(bp30.max)) : "—"} />
            <StatCard label="Lowest sys" value={bp30 ? String(Math.round(bp30.min)) : "—"} />
            <div className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm sm:col-span-2 lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">Trend (systolic)</p>
              <p className="mt-1 text-sm font-medium text-[#1A2E22]">
                {bpTrend(bpRows) === "improving" ? "Improving recently" : bpTrend(bpRows) === "worsening" ? "Worsening recently" : "Steady recently"}
              </p>
            </div>
          </section>
          <ReadingListBp rows={bpRows.slice(0, 30)} who={who} onDelete={handleDelete} pending={pending} />
        </>
      ) : null}

      {!empty && tab === "bs" ? (
        <>
          <VitalsLineChart points={bsChartPoints} yMin={bsYBounds.min} yMax={bsYBounds.max} bandLow={70} bandHigh={140} yLabel="Glucose" />
          <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Avg (7 days)" value={bs7 ? `${Math.round(bs7.avg)} mg/dL eq` : "—"} />
            <StatCard label="Avg (30 days)" value={bs30 ? `${Math.round(bs30.avg)} mg/dL eq` : "—"} />
            <StatCard label="Highest" value={bs30 ? String(Math.round(bs30.max)) : "—"} />
            <StatCard label="Lowest" value={bs30 ? String(Math.round(bs30.min)) : "—"} />
            <div className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm sm:col-span-2 lg:col-span-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">Trend</p>
              <p className="mt-1 text-sm font-medium text-[#1A2E22]">
                {bsTrend(bsRows) === "improving" ? "Improving recently" : bsTrend(bsRows) === "worsening" ? "Worsening recently" : "Steady recently"}
              </p>
            </div>
          </section>
          <ReadingListBs rows={bsRows.slice(0, 30)} who={who} onDelete={handleDelete} pending={pending} />
        </>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <div ref={formAnchorRef} id="vitals-log-form" />
        {tab === "bp" ? <BloodPressureForm profileId={profileId} /> : <BloodSugarForm profileId={profileId} />}
      </div>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-[#8A9A8D]">{label}</p>
      <p className="font-display mt-1 text-xl text-[#1A2E22]">{value}</p>
    </div>
  );
}

function ReadingListBp({
  rows,
  who,
  onDelete,
  pending,
}: {
  rows: VitalRow[];
  who: (loggedBy: string | null, loggedByName: string | null) => string;
  onDelete: (id: string) => void;
  pending: boolean;
}) {
  return (
    <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
      <h3 className="font-display text-lg text-[#1A2E22]">Recent readings</h3>
      <ul className="mt-4 divide-y divide-[#E8E0D8]">
        {rows.map((r) => {
          const dec = decorateBp(r);
          const color = BP_COLORS[dec.bucket];
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-[#1A2E22]">
                  {r.systolic}/{r.diastolic} mmHg
                  {r.heart_rate ? <span className="text-sm font-normal text-[#5C6D5F]"> · HR {r.heart_rate}</span> : null}
                </p>
                <p className="text-xs text-[#8A9A8D]">{formatWhen(r.measured_at)} · {who(r.logged_by, r.logged_by_name)}</p>
                {r.notes?.trim() ? <p className="mt-1 text-sm text-[#5C6D5F]">{r.notes}</p> : null}
              </div>
              <span className="rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ backgroundColor: color }}>
                {dec.label}
              </span>
              <button type="button" disabled={pending} className="text-sm font-semibold text-[#c45c4a] hover:underline disabled:opacity-50" onClick={() => onDelete(r.id)}>
                Delete
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function ReadingListBs({
  rows,
  who,
  onDelete,
  pending,
}: {
  rows: VitalRow[];
  who: (loggedBy: string | null, loggedByName: string | null) => string;
  onDelete: (id: string) => void;
  pending: boolean;
}) {
  return (
    <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
      <h3 className="font-display text-lg text-[#1A2E22]">Recent readings</h3>
      <ul className="mt-4 divide-y divide-[#E8E0D8]">
        {rows.map((r) => {
          const dec = decorateBs(r);
          const color = BS_COLORS[dec.bucket];
          return (
            <li key={r.id} className="flex flex-wrap items-center gap-3 py-4 first:pt-0">
              <div className="min-w-0 flex-1">
                <p className="font-medium text-[#1A2E22]">
                  {r.blood_sugar_value} {r.blood_sugar_unit ?? "mg/dL"}
                  {r.blood_sugar_context ? <span className="text-sm font-normal text-[#5C6D5F]"> · {r.blood_sugar_context}</span> : null}
                </p>
                <p className="text-xs text-[#8A9A8D]">{formatWhen(r.measured_at)} · {who(r.logged_by, r.logged_by_name)}</p>
                {r.notes?.trim() ? <p className="mt-1 text-sm text-[#5C6D5F]">{r.notes}</p> : null}
              </div>
              <span className="rounded-full px-3 py-1 text-xs font-semibold text-white" style={{ backgroundColor: color }}>
                {dec.label}
              </span>
              <button type="button" disabled={pending} className="text-sm font-semibold text-[#c45c4a] hover:underline disabled:opacity-50" onClick={() => onDelete(r.id)}>
                Delete
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
