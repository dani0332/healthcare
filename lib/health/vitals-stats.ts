import { bloodSugarMgDl, classifyBloodPressure, classifyBloodSugarMgDl } from "@/lib/health/vitals-classify";

const EXPECTED_SENTINEL = "[expected]";

export function isExpectedReading(notes: string | null | undefined): boolean {
  return (notes ?? "").toLowerCase().startsWith(EXPECTED_SENTINEL);
}

export type VitalRow = {
  id: string;
  vital_type: string;
  measured_at: string;
  systolic: number | null;
  diastolic: number | null;
  heart_rate: number | null;
  blood_sugar_value: number | null;
  blood_sugar_unit: string | null;
  blood_sugar_context: string | null;
  notes: string | null;
  logged_by: string | null;
  logged_by_name: string | null;
  weight_value?: number | null;
  weight_unit?: string | null;
  temperature_value?: number | null;
  temperature_unit?: string | null;
  oxygen_saturation?: number | null;
};

function daysAgoIso(days: number) {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

export function filterSince(rows: VitalRow[], iso: string) {
  return rows.filter((r) => new Date(r.measured_at).getTime() >= new Date(iso).getTime());
}

export function bpStats(rows: VitalRow[]) {
  const sys = rows.map((r) => r.systolic).filter((n): n is number => typeof n === "number" && Number.isFinite(n));
  if (sys.length === 0) return null;
  const avg = sys.reduce((a, b) => a + b, 0) / sys.length;
  return { avg, min: Math.min(...sys), max: Math.max(...sys) };
}

export function bsStatsMg(rows: VitalRow[]) {
  const vals: number[] = [];
  for (const r of rows) {
    if (r.blood_sugar_value == null) continue;
    const u = (r.blood_sugar_unit as "mg/dL" | "mmol/L") || "mg/dL";
    vals.push(bloodSugarMgDl(r.blood_sugar_value, u === "mmol/L" ? "mmol/L" : "mg/dL"));
  }
  if (vals.length === 0) return null;
  const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
  return { avg, min: Math.min(...vals), max: Math.max(...vals) };
}

export function trendLabel(currentAvg: number, previousAvg: number): "improving" | "worsening" | "steady" {
  const diff = currentAvg - previousAvg;
  if (Math.abs(diff) < 3) return "steady";
  return diff < 0 ? "improving" : "worsening";
}

export function genericStats(values: number[]): {
  avg: number;
  min: number;
  max: number;
} | null {
  const valid = values.filter((v) => Number.isFinite(v));
  if (valid.length === 0) return null;
  const avg = valid.reduce((a, b) => a + b, 0) / valid.length;
  return { avg, min: Math.min(...valid), max: Math.max(...valid) };
}

export function genericTrend(
  rows: VitalRow[],
  getValue: (r: VitalRow) => number | null | undefined,
): "improving" | "worsening" | "steady" {
  function daysAgoIso(days: number) {
    const d = new Date();
    d.setDate(d.getDate() - days);
    return d.toISOString();
  }
  const last7 = filterSince(rows, daysAgoIso(7))
    .map(getValue)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const prev7 = rows
    .filter((r) => {
      const t = new Date(r.measured_at).getTime();
      const a = new Date(daysAgoIso(14)).getTime();
      const b = new Date(daysAgoIso(7)).getTime();
      return t >= a && t < b;
    })
    .map(getValue)
    .filter((v): v is number => v != null && Number.isFinite(v));
  const a = genericStats(last7);
  const b = genericStats(prev7);
  if (!a || !b) return "steady";
  return trendLabel(a.avg, b.avg);
}

export function bpTrend(bpRows: VitalRow[]) {
  const last7 = filterSince(bpRows, daysAgoIso(7));
  const prev7 = bpRows.filter((r) => {
    const t = new Date(r.measured_at).getTime();
    const a = new Date(daysAgoIso(14)).getTime();
    const b = new Date(daysAgoIso(7)).getTime();
    return t >= a && t < b;
  });
  const a = bpStats(last7);
  const b = bpStats(prev7);
  if (!a || !b || b.avg === 0) return "steady" as const;
  return trendLabel(a.avg, b.avg);
}

export function bsTrend(bsRows: VitalRow[]) {
  const last7 = filterSince(bsRows, daysAgoIso(7));
  const prev7 = bsRows.filter((r) => {
    const t = new Date(r.measured_at).getTime();
    const a = new Date(daysAgoIso(14)).getTime();
    const b = new Date(daysAgoIso(7)).getTime();
    return t >= a && t < b;
  });
  const a = bsStatsMg(last7);
  const b = bsStatsMg(prev7);
  if (!a || !b) return "steady" as const;
  return trendLabel(a.avg, b.avg);
}

export function decorateBp(row: VitalRow) {
  const s = row.systolic ?? 0;
  const d = row.diastolic ?? 0;
  const { bucket, label } = classifyBloodPressure(s, d);
  if (bucket !== "crisis" && isExpectedReading(row.notes)) {
    return { bucket: "normal" as const, label: "Within expected range" };
  }
  return { bucket, label };
}

export function decorateBs(row: VitalRow) {
  const v = row.blood_sugar_value ?? 0;
  const u = (row.blood_sugar_unit as "mg/dL" | "mmol/L") || "mg/dL";
  const mg = bloodSugarMgDl(v, u === "mmol/L" ? "mmol/L" : "mg/dL");
  const ctx = row.blood_sugar_context ?? "Random";
  if (isExpectedReading(row.notes)) {
    return { bucket: "normal" as const, label: "Within expected range" };
  }
  return classifyBloodSugarMgDl(mg, ctx);
}
