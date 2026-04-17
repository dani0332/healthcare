"use client";

import type { InteractionWarning } from "@/lib/fda-interactions";
import { useEffect, useMemo, useState } from "react";

type Med = {
  id: string;
  name: string;
  dosage: string;
};

type Props = {
  profileId: string;
  medications: Med[];
  /** When set, only show warnings that include this medication. */
  onlyForMedicationId?: string;
};

const DISCLAIMER =
  "Drug interaction information is sourced from the FDA drug label database and is provided for informational purposes only. This is not medical advice. Always consult your pharmacist or doctor before making any changes to medications.";

function WarningTriangle({ className }: { className?: string }) {
  return (
    <svg className={className} width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M12 2L1 21h22L12 2zm0 3.84L18.55 19H5.45L12 5.84zM11 10h2v5h-2v-5zm0 7h2v2h-2v-2z" />
    </svg>
  );
}

function severityStyles(sev: InteractionWarning["severity"]) {
  if (sev === "severe") {
    return {
      wrap: "border-[#e8a8a8] bg-[#FCEAEA] text-[#7a2a2a]",
      badge: "bg-[#c45c4a] text-white",
    };
  }
  if (sev === "moderate") {
    return {
      wrap: "border-[#F2A97E] bg-[#FDF0E8] text-[#8b4a24]",
      badge: "bg-[#E8B86D] text-[#1A2E22]",
    };
  }
  return {
    wrap: "border-[#E8D4A8] bg-[#FDF4E3] text-[#7a5f1a]",
    badge: "bg-[#E8B86D]/90 text-[#1A2E22]",
  };
}

function WarningCard({ w }: { w: InteractionWarning }) {
  const [open, setOpen] = useState(false);
  const styles = severityStyles(w.severity);
  const excerpt = w.description.length > 200 ? `${w.description.slice(0, 200).trim()}…` : w.description;

  return (
    <div className={`kincare-interaction-card rounded-[12px] border p-4 shadow-sm ${styles.wrap}`}>
      <div className="flex gap-3">
        <WarningTriangle className="mt-0.5 shrink-0 text-[#E8B86D]" />
        <div className="min-w-0 flex-1">
          <p className="font-semibold text-[#1A2E22]">
            {w.medication1} + {w.medication2}
          </p>
          <span className={`mt-2 inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide ${styles.badge}`}>
            {w.severity}
          </span>
          <p className="mt-3 text-sm leading-relaxed opacity-95">{open ? w.description : excerpt}</p>
          {w.description.length > 200 ? (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              className="mt-2 text-sm font-semibold underline underline-offset-2 hover:opacity-90"
            >
              {open ? "Show less" : "Learn more"}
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

export function InteractionChecker({ profileId, medications, onlyForMedicationId }: Props) {
  const [loading, setLoading] = useState(true);
  const [unavailable, setUnavailable] = useState(false);
  const [warnings, setWarnings] = useState<InteractionWarning[]>([]);

  const payload = useMemo(
    () => medications.slice(0, 8).map((m) => ({ id: m.id, name: m.name })),
    [medications],
  );

  useEffect(() => {
    let cancelled = false;
    if (payload.length < 2) {
      setLoading(false);
      setWarnings([]);
      return;
    }

    (async () => {
      setLoading(true);
      setUnavailable(false);
      try {
        const res = await fetch("/api/interactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ medications: payload }),
        });
        if (!res.ok) {
          if (!cancelled) {
            setUnavailable(true);
            setWarnings([]);
          }
          return;
        }
        const data = (await res.json()) as { interactions?: InteractionWarning[] };
        const list = data.interactions ?? [];
        if (!cancelled) setWarnings(Array.isArray(list) ? list : []);
      } catch {
        if (!cancelled) {
          setUnavailable(true);
          setWarnings([]);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [payload, profileId]);

  const filtered = useMemo(() => {
    if (!onlyForMedicationId) return warnings;
    return warnings.filter((w) => w.medication1Id === onlyForMedicationId || w.medication2Id === onlyForMedicationId);
  }, [warnings, onlyForMedicationId]);

  if (medications.length < 2) return null;

  return (
    <section className="mt-10 bg-white" aria-labelledby="interaction-check-heading">
      <h2 id="interaction-check-heading" className="font-display text-xl font-medium text-[#1A2E22]">
        Drug Interaction Check
      </h2>

      <div className="mt-4 rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm sm:p-6">
        {loading ? (
          <div
            style={{
              background: "var(--color-background-primary)",
              borderRadius: "16px",
              border: "0.5px solid var(--color-border-tertiary)",
              padding: "20px",
              marginTop: "16px",
            }}
            className="flex items-center gap-3 text-sm text-[#5C6D5F]"
          >
            <span
              className="inline-block h-5 w-5 animate-spin rounded-full border-2 border-[#7BAE8A] border-t-transparent"
              aria-hidden
            />
            Checking for drug interactions…
          </div>
        ) : unavailable ? (
          <p className="text-sm leading-relaxed text-[#7a5f1a]">
            Interaction check temporarily unavailable. Please consult your pharmacist.
          </p>
        ) : filtered.length === 0 ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-[#7BAE8A]/45 bg-[#EBF4EE] px-4 py-2 text-sm font-semibold text-[#2d5c3d]">
            <span className="text-base" aria-hidden>
              ✓
            </span>
            No known interactions detected
          </div>
        ) : (
          <ul className="space-y-4">
            {filtered.map((w) => (
              <li key={`${w.medication1Id}-${w.medication2Id}`}>
                <WarningCard w={w} />
              </li>
            ))}
          </ul>
        )}

        <p className="mt-6 border-t border-[#E8E0D8] pt-4 text-xs leading-relaxed text-[#5C6D5F]">{DISCLAIMER}</p>
      </div>
    </section>
  );
}
