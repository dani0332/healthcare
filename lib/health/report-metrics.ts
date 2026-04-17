import { addDaysYmd } from "@/lib/parse-local-date";
import { bloodSugarMgDl, classifyBloodSugarMgDl } from "@/lib/health/vitals-classify";
import type { VitalRow } from "@/lib/health/vitals-stats";

export type ActiveMed = { id: string; name: string; dosage: string | null };

export type DoseSlice = {
  medication_id: string;
  scheduled_date: string;
  taken: boolean | null;
};

/** Inclusive day range as YYYY-MM-DD strings (assumes start <= end). */
export function enumerateDaysYmd(startYmd: string, endYmd: string): string[] {
  const out: string[] = [];
  let cur = startYmd;
  for (;;) {
    out.push(cur);
    if (cur >= endYmd) break;
    cur = addDaysYmd(cur, 1);
  }
  return out;
}

export function computeMedicationAdherence(activeMeds: ActiveMed[], doses: DoseSlice[], startYmd: string, endYmd: string) {
  const days = enumerateDaysYmd(startYmd, endYmd);
  const dayCount = days.length;
  let scheduledTotal = 0;
  let takenTotal = 0;

  const doseKey = (medId: string, ymd: string) => `${medId}|${ymd}`;
  const takenSet = new Set<string>();
  for (const d of doses) {
    if (d.taken === true) takenSet.add(doseKey(d.medication_id, d.scheduled_date));
  }

  for (const day of days) {
    for (const m of activeMeds) {
      scheduledTotal += 1;
      if (takenSet.has(doseKey(m.id, day))) takenTotal += 1;
    }
  }

  const overallPct = scheduledTotal === 0 ? null : Math.round((takenTotal / scheduledTotal) * 1000) / 10;

  const perMed = activeMeds.map((m) => {
    let takenDays = 0;
    for (const day of days) {
      if (takenSet.has(doseKey(m.id, day))) takenDays += 1;
    }
    const pct = dayCount === 0 ? 0 : Math.round((takenDays / dayCount) * 1000) / 10;
    const label = [m.name.trim(), m.dosage?.trim()].filter(Boolean).join(" · ");
    return { id: m.id, label: label || m.name, takenDays, expectedDays: dayCount, pct };
  });

  return { scheduledTotal, takenTotal, overallPct, perMed, dayCount };
}

export function bpAverages(rows: VitalRow[]) {
  const sys = rows.map((r) => r.systolic).filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  const dia = rows.map((r) => r.diastolic).filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  if (sys.length === 0 || dia.length === 0) return null;
  const avgSys = sys.reduce((a, b) => a + b, 0) / sys.length;
  const avgDia = dia.reduce((a, b) => a + b, 0) / dia.length;
  return { avgSys, avgDia };
}

export function bpHighLow(rows: VitalRow[]) {
  if (rows.length === 0) return null;
  let hi = rows[0]!;
  let lo = rows[0]!;
  for (const r of rows) {
    const s = r.systolic ?? -1;
    if ((hi.systolic ?? -1) < s) hi = r;
    if ((lo.systolic ?? 9999) > s && s >= 0) lo = r;
  }
  return { highest: hi, lowest: lo };
}

/** Compare earlier vs later readings in the window (by time). */
export function bpTrendInWindow(rows: VitalRow[]): "Improving" | "Stable" | "Worsening" {
  if (rows.length < 2) return "Stable";
  const sorted = [...rows].sort((a, b) => new Date(a.measured_at).getTime() - new Date(b.measured_at).getTime());
  const mid = Math.max(1, Math.floor(sorted.length / 2));
  const first = sorted.slice(0, mid);
  const second = sorted.slice(mid);
  const avgSys = (part: VitalRow[]) => {
    const s = part.map((r) => r.systolic).filter((n): n is number => typeof n === "number" && Number.isFinite(n));
    if (s.length === 0) return null;
    return s.reduce((a, b) => a + b, 0) / s.length;
  };
  const a = avgSys(first);
  const b = avgSys(second);
  if (a == null || b == null) return "Stable";
  const diff = b - a;
  if (Math.abs(diff) < 3) return "Stable";
  return diff < 0 ? "Improving" : "Worsening";
}

function ctxLower(ctx: string | null | undefined) {
  return (ctx ?? "").toLowerCase();
}

export function isFastingContext(ctx: string | null | undefined): boolean {
  const c = ctxLower(ctx);
  return c.includes("fast") || c.includes("before meal") || c.includes("before breakfast") || c.includes("ac");
}

export function isPostMealContext(ctx: string | null | undefined): boolean {
  const c = ctxLower(ctx);
  return c.includes("post") || c.includes("after meal") || c.includes("after breakfast") || c.includes("pp");
}

export function bsFastingPostStats(rows: VitalRow[]) {
  const fasting: number[] = [];
  const post: number[] = [];
  for (const r of rows) {
    if (r.blood_sugar_value == null) continue;
    const u = (r.blood_sugar_unit as "mg/dL" | "mmol/L") || "mg/dL";
    const mg = bloodSugarMgDl(r.blood_sugar_value, u === "mmol/L" ? "mmol/L" : "mg/dL");
    if (isFastingContext(r.blood_sugar_context)) fasting.push(mg);
    else if (isPostMealContext(r.blood_sugar_context)) post.push(mg);
  }
  const avg = (xs: number[]) => (xs.length === 0 ? null : xs.reduce((a, b) => a + b, 0) / xs.length);
  return {
    avgFastingMg: avg(fasting),
    avgPostMealMg: avg(post),
    fastingCount: fasting.length,
    postCount: post.length,
  };
}

export function bsTargetPercentInRange(rows: VitalRow[]) {
  if (rows.length === 0) return null;
  let inRange = 0;
  for (const r of rows) {
    if (r.blood_sugar_value == null) continue;
    const u = (r.blood_sugar_unit as "mg/dL" | "mmol/L") || "mg/dL";
    const mg = bloodSugarMgDl(r.blood_sugar_value, u === "mmol/L" ? "mmol/L" : "mg/dL");
    const { bucket } = classifyBloodSugarMgDl(mg, r.blood_sugar_context ?? "Random");
    if (bucket === "normal") inRange += 1;
  }
  return Math.round((inRange / rows.length) * 1000) / 10;
}
