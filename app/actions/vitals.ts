"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { logAuditEvent } from "@/lib/audit-log";

export type LogVitalInput = {
  profileId: string;
  vitalType: string;
  measuredAt: string;
  systolic?: number | null;
  diastolic?: number | null;
  heartRate?: number | null;
  bloodSugarValue?: number | null;
  bloodSugarUnit?: string | null;
  bloodSugarContext?: string | null;
  notes: string;
  /** For weight / O2 / temp / other — appended to notes if vital type is generic. */
  genericValue?: string | null;
};

async function assertProfileOwner(supabase: Awaited<ReturnType<typeof createClient>>, profileId: string, userId: string) {
  const { data: profile, error } = await supabase
    .from("care_profiles")
    .select("id, owner_id")
    .eq("id", profileId)
    .single();
  if (error || !profile || profile.owner_id !== userId) return false;
  return true;
}

function loggedByNameFromUser(user: { email?: string | null; user_metadata?: Record<string, unknown> }) {
  const meta = user.user_metadata ?? {};
  const full = typeof meta.full_name === "string" ? meta.full_name.trim() : "";
  if (full) return full;
  return user.email?.trim() || "Caregiver";
}

function parseNullableNumber(value: string | null | undefined) {
  if (!value?.trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export async function logVital(input: LogVitalInput): Promise<{ error?: string }> {
  const profileId = input.profileId.trim();
  const vitalType = input.vitalType.trim();
  const measuredAt = input.measuredAt.trim();
  if (!profileId || !vitalType || !measuredAt) {
    return { error: "Please complete required fields." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertProfileOwner(supabase, profileId, user.id))) {
    return { error: "Access denied." };
  }

  const baseNotes = input.notes.trim();
  const generic = input.genericValue?.trim() ?? "";
  const combinedNotes =
    vitalType !== "blood_pressure" && vitalType !== "blood_sugar" && generic
      ? [generic, baseNotes].filter(Boolean).join(" — ") || null
      : baseNotes || null;

  const payload: Record<string, unknown> = {
    profile_id: profileId,
    vital_type: vitalType,
    measured_at: measuredAt,
    notes: combinedNotes,
    logged_by: user.id,
    logged_by_name: loggedByNameFromUser(user),
  };

  if (vitalType === "blood_pressure") {
    payload.systolic = input.systolic ?? null;
    payload.diastolic = input.diastolic ?? null;
    payload.heart_rate = input.heartRate ?? null;
  } else if (vitalType === "blood_sugar") {
    payload.blood_sugar_value = input.bloodSugarValue ?? null;
    payload.blood_sugar_unit = input.bloodSugarUnit?.trim() || "mg/dL";
    payload.blood_sugar_context = input.bloodSugarContext?.trim() || null;
  } else if (vitalType === "weight") {
    payload.weight_value = parseNullableNumber(input.genericValue);
    payload.weight_unit = "lbs";
  } else if (vitalType === "temperature") {
    payload.temperature_value = parseNullableNumber(input.genericValue);
    payload.temperature_unit = "F";
  } else if (vitalType === "spo2") {
    payload.oxygen_saturation = parseNullableNumber(input.genericValue);
  }

  const { error } = await supabase.from("health_vitals").insert(payload);
  if (error) {
    console.error("health_vitals insert:", error.message);
    return { error: "Could not save vital. Please try again." };
  }

  revalidatePath("/vitals");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  await logAuditEvent({
    action: "log_vital",
    resourceType: "vital",
    profileId,
    metadata: { vitalType },
  });
  return {};
}

export async function deleteVital(vitalId: string): Promise<{ error?: string }> {
  const id = vitalId.trim();
  if (!id) return { error: "Missing id." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: row, error: fetchErr } = await supabase
    .from("health_vitals")
    .select("id, profile_id")
    .eq("id", id)
    .single();

  if (fetchErr || !row) return { error: "Reading not found." };
  if (!(await assertProfileOwner(supabase, row.profile_id as string, user.id))) {
    return { error: "Access denied." };
  }

  const { error } = await supabase.from("health_vitals").delete().eq("id", id);
  if (error) {
    console.error("deleteVital:", error.message);
    return { error: "Could not delete reading." };
  }

  revalidatePath("/vitals");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  await logAuditEvent({
    action: "delete_vital",
    resourceType: "vital",
    resourceId: id,
    profileId: row.profile_id as string,
  });
  return {};
}
