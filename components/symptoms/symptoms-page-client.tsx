"use client";

import { deleteSymptom } from "@/app/actions/symptom";
import { getSymptomPhotoUrl } from "@/app/actions/symptom-photos";
import { SymptomForm } from "@/components/symptoms/symptom-form";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, useTransition } from "react";

export type SymptomRow = {
  id: string;
  symptom: string;
  severity: number;
  duration: string | null;
  notes: string | null;
  occurred_at: string;
  photo_path: string | null;
};

function severityStyle(sev: number) {
  const t = (Math.min(10, Math.max(1, sev)) - 1) / 9;
  const h = 120 - t * 120;
  return { backgroundColor: `hsl(${h}, 55%, 42%)` };
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

function openSymptomReport(profileName: string, rows: SymptomRow[]) {
  const body = rows
    .map(
      (r) =>
        `<tr><td>${formatWhen(r.occurred_at)}</td><td>${r.symptom.replace(/</g, "")}</td><td>${r.severity}</td><td>${(r.duration ?? "").replace(/</g, "")}</td><td>${(r.notes ?? "").replace(/</g, "")}</td></tr>`,
    )
    .join("");
  const w = window.open("", "_blank", "noopener,noreferrer,width=900,height=1100");
  if (!w) return;
  w.document.write(`<!DOCTYPE html><html><head><title>Symptom report</title><style>
    body{font-family:system-ui,sans-serif;padding:24px;color:#1a2e22;}
    table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px;}
    th,td{border:1px solid #e8e0d8;padding:8px;text-align:left;}
    th{background:#f3eee8;}
  </style></head><body>
  <h1>${profileName} — symptom journal (last 30 days)</h1>
  <p>For reference only. Consult your doctor for medical advice.</p>
  <table><thead><tr><th>When</th><th>Symptom</th><th>Severity</th><th>Duration</th><th>Notes</th></tr></thead><tbody>${body}</tbody></table>
  </body></html>`);
  w.document.close();
  w.focus();
  w.print();
}

type Props = {
  profileId: string;
  profileName: string;
  grouped: { dateLabel: string; ymd: string; items: SymptomRow[] }[];
  distinctSymptoms: string[];
};

export function SymptomsPageClient({ profileId, profileName, grouped, distinctSymptoms }: Props) {
  const router = useRouter();
  const [filter, setFilter] = useState("");
  const [pending, startTransition] = useTransition();
  const [photoUrlById, setPhotoUrlById] = useState<Record<string, string>>({});
  const [photoErrorById, setPhotoErrorById] = useState<Record<string, true>>({});
  const [selectedPhotoUrl, setSelectedPhotoUrl] = useState<string | null>(null);

  useEffect(() => {
    const items = grouped
      .flatMap((g) => g.items)
      .filter((i) => i.photo_path && i.photo_path.trim().length > 0);
    if (items.length === 0) {
      setPhotoUrlById({});
      setPhotoErrorById({});
      return;
    }
    setPhotoUrlById({});
    setPhotoErrorById({});

    let cancelled = false;
    for (const item of items) {
      void (async () => {
        const res = await getSymptomPhotoUrl(item.photo_path!);
        if (cancelled) return;
        if ("error" in res) {
          setPhotoErrorById((p) => ({ ...p, [item.id]: true }));
        } else {
          setPhotoUrlById((p) => ({ ...p, [item.id]: res.url }));
        }
      })();
    }
    return () => {
      cancelled = true;
    };
  }, [grouped]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") setSelectedPhotoUrl(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);

  const filtered = useMemo(() => {
    if (!filter.trim()) return grouped;
    return grouped
      .map((g) => ({
        ...g,
        items: g.items.filter((i) => i.symptom === filter),
      }))
      .filter((g) => g.items.length > 0);
  }, [grouped, filter]);

  const flat30 = useMemo(() => grouped.flatMap((g) => g.items), [grouped]);

  function handleDelete(id: string) {
    if (!confirm("Remove this symptom entry?")) return;
    startTransition(async () => {
      await deleteSymptom(id);
      router.refresh();
    });
  }

  const empty = grouped.every((g) => g.items.length === 0);

  function hasPhotoPath(r: SymptomRow) {
    return Boolean(r.photo_path?.trim());
  }

  function isPhotoLoading(id: string, r: SymptomRow) {
    if (!hasPhotoPath(r)) return false;
    return !photoUrlById[id] && !photoErrorById[id];
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap gap-3">
        <Link
          href={`/report?profileId=${encodeURIComponent(profileId)}`}
          className="rounded-full border border-[#A89CC8]/45 bg-white px-4 py-2 text-sm font-semibold text-[#6f628f] hover:bg-[#f1edf8]"
        >
          Generate report (all health)
        </Link>
        <button
          type="button"
          onClick={() => openSymptomReport(profileName, flat30)}
          className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:opacity-95"
        >
          Doctor visit report (symptoms)
        </button>
      </div>

      <SymptomForm profileId={profileId} />

      <div className="flex flex-wrap items-center gap-3">
        <label className="text-sm font-medium text-[#2d4a38]" htmlFor="sx-filter">
          Filter
        </label>
        <select
          id="sx-filter"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm text-[#1A2E22] outline-none focus:border-[#7BAE8A]"
        >
          <option value="">All symptoms</option>
          {distinctSymptoms.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {empty ? (
        <div className="rounded-2xl border border-[#E8E0D8] bg-white p-10 text-center shadow-sm">
          <p className="font-display text-xl text-[#1A2E22]">Quiet days are okay too</p>
          <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-[#5C6D5F]">
            When something comes up — even small changes — jot it here. Patterns help doctors help your loved one.
          </p>
        </div>
      ) : (
        <div className="space-y-8">
          {selectedPhotoUrl ? (
            <div
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/80"
              onClick={() => setSelectedPhotoUrl(null)}
              role="presentation"
            >
              <button
                type="button"
                className="fixed right-4 top-4 z-[60] text-2xl font-bold text-white"
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedPhotoUrl(null);
                }}
                aria-label="Close"
              >
                ×
              </button>
              <div
                className="flex max-h-full max-w-full items-center justify-center p-4"
                onClick={(e) => e.stopPropagation()}
              >
                <img
                  src={selectedPhotoUrl}
                  alt="Symptom attachment"
                  className="max-h-full max-w-full object-contain"
                />
              </div>
            </div>
          ) : null}
          {filtered.map((group) => (
            <section key={group.ymd} className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <h2 className="font-display text-lg text-[#1A2E22]">{group.dateLabel}</h2>
              <ul className="mt-4 space-y-4">
                {group.items.map((r) => (
                  <li key={r.id} className="flex flex-wrap gap-3 border-b border-[#F3EEE8] pb-4 last:border-0">
                    <div className="min-w-0 flex-1">
                      <p className="text-base font-semibold text-[#1A2E22]">{r.symptom}</p>
                      <p className="mt-1 text-xs text-[#8A9A8D]">{formatWhen(r.occurred_at)}</p>
                      {r.duration?.trim() ? <p className="mt-1 text-sm text-[#5C6D5F]">Duration: {r.duration}</p> : null}
                      {r.notes?.trim() ? <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">{r.notes}</p> : null}
                      {hasPhotoPath(r) ? (
                        <div className="mt-2">
                          {isPhotoLoading(r.id, r) ? (
                            <div>
                              <p className="text-xs text-[#5C6D5F]">
                                <span aria-hidden>📷</span> Photo attached
                              </p>
                              <div
                                className="mt-2 h-32 w-full animate-pulse rounded-lg bg-[#E8E0D8]"
                                aria-hidden
                              />
                            </div>
                          ) : photoErrorById[r.id] ? (
                            <p className="text-xs text-[#5C6D5F]/50">Photo unavailable</p>
                          ) : photoUrlById[r.id] ? (
                            <button
                              type="button"
                              onClick={() => setSelectedPhotoUrl(photoUrlById[r.id]!)}
                              className="mt-2 block w-full max-w-full cursor-pointer text-left"
                            >
                              <img
                                src={photoUrlById[r.id]!}
                                alt=""
                                className="max-h-40 w-full rounded-lg object-cover"
                              />
                            </button>
                          ) : null}
                        </div>
                      ) : null}
                    </div>
                    <span
                      className="h-fit rounded-full px-3 py-1 text-xs font-bold text-white"
                      style={severityStyle(r.severity)}
                    >
                      {r.severity}/10
                    </span>
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => handleDelete(r.id)}
                      className="h-fit text-sm font-semibold text-[#c45c4a] hover:underline disabled:opacity-50"
                    >
                      Delete
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
