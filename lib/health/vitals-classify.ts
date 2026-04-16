/** AHA-style BP buckets for UI (not clinical diagnosis). */
export type BpBucket = "normal" | "elevated" | "stage1" | "stage2" | "crisis";

export function classifyBloodPressure(systolic: number, diastolic: number): {
  bucket: BpBucket;
  label: string;
} {
  if (systolic > 180 || diastolic > 120) {
    return { bucket: "crisis", label: "Hypertensive crisis" };
  }
  if (systolic >= 140 || diastolic >= 90) {
    return { bucket: "stage2", label: "High blood pressure (Stage 2)" };
  }
  if (systolic >= 130 || diastolic >= 80) {
    return { bucket: "stage1", label: "High blood pressure (Stage 1)" };
  }
  if (systolic >= 120 && diastolic < 80) {
    return { bucket: "elevated", label: "Elevated" };
  }
  return { bucket: "normal", label: "Normal" };
}

export const BP_COLORS: Record<BpBucket, string> = {
  normal: "#7BAE8A",
  elevated: "#E8B86D",
  stage1: "#F2A97E",
  stage2: "#E24B4A",
  crisis: "#7B6BAA",
};

/** ADA-style glucose (mg/dL); mmol/L converted for thresholds. */
export type BsBucket = "low" | "normal" | "pre" | "high";

export function bloodSugarMgDl(value: number, unit: "mg/dL" | "mmol/L"): number {
  if (unit === "mmol/L") return value * 18;
  return value;
}

export function classifyBloodSugarMgDl(mgDl: number, context: string): { bucket: BsBucket; label: string } {
  const ctx = context.toLowerCase();
  const fasting = ctx.includes("fasting") || ctx.includes("before meal");

  if (mgDl < 70) {
    return { bucket: "low", label: "Low (hypoglycemia risk)" };
  }

  if (fasting) {
    if (mgDl < 100) return { bucket: "normal", label: "Normal (fasting)" };
    if (mgDl < 126) return { bucket: "pre", label: "Prediabetes range (fasting)" };
    return { bucket: "high", label: "High (fasting)" };
  }

  // post-meal / general
  if (mgDl < 140) return { bucket: "normal", label: "Normal" };
  if (mgDl < 200) return { bucket: "pre", label: "Elevated (2h post-meal guidance)" };
  return { bucket: "high", label: "High" };
}

export const BS_COLORS: Record<BsBucket, string> = {
  low: "#89B8D4",
  normal: "#7BAE8A",
  pre: "#E8B86D",
  high: "#E24B4A",
};
