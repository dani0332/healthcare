"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type LogDoseInput = {
  medicationId: string;
  profileId: string;
  scheduledDate: string;
  taken: boolean;
  skippedReason: string;
  notes: string;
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

async function assertMedicationOnProfile(
  supabase: Awaited<ReturnType<typeof createClient>>,
  medicationId: string,
  profileId: string,
) {
  const { data: med, error } = await supabase
    .from("medications")
    .select("id, profile_id")
    .eq("id", medicationId)
    .single();
  if (error || !med || med.profile_id !== profileId) return false;
  return true;
}

export async function logDose(input: LogDoseInput): Promise<{ error?: string }> {
  const medicationId = input.medicationId.trim();
  const profileId = input.profileId.trim();
  const scheduledDate = input.scheduledDate.trim();
  if (!medicationId || !profileId || !scheduledDate) {
    return { error: "Missing dose information." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  if (!(await assertProfileOwner(supabase, profileId, user.id))) {
    return { error: "You do not have access to this profile." };
  }
  if (!(await assertMedicationOnProfile(supabase, medicationId, profileId))) {
    return { error: "Medication not found for this profile." };
  }

  const row = {
    medication_id: medicationId,
    profile_id: profileId,
    scheduled_date: scheduledDate,
    taken: input.taken,
    skipped: input.taken ? false : true,
    skip_reason: input.taken ? null : input.skippedReason.trim() || null,
    notes: input.notes.trim() || null,
    taken_at: input.taken ? new Date().toISOString() : null,
    logged_by: user.id,
  };

  const { error } = await supabase.from("medication_doses").upsert(row, {
    onConflict: "medication_id,scheduled_date",
  });

  if (error) {
    console.error("medication_doses upsert:", error.message);
    return { error: "Could not save dose. If this persists, verify the medication_doses table has a unique constraint on (medication_id, scheduled_date)." };
  }

  return {};
}

export async function markAllDosesTakenForToday(profileId: string, scheduledDate: string): Promise<{ error?: string }> {
  const pid = profileId.trim();
  const date = scheduledDate.trim();
  if (!pid || !date) return { error: "Invalid request." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertProfileOwner(supabase, pid, user.id))) {
    return { error: "Access denied." };
  }

  const { data: meds, error: medErr } = await supabase
    .from("medications")
    .select("id")
    .eq("profile_id", pid)
    .eq("is_active", true);

  if (medErr || !meds?.length) {
    return { error: "No active medications to mark." };
  }

  const now = new Date().toISOString();
  const rows = meds.map((m) => ({
    medication_id: m.id as string,
    profile_id: pid,
    scheduled_date: date,
    taken: true,
    skipped: false,
    skip_reason: null,
    notes: null,
    taken_at: now,
    logged_by: user.id,
  }));

  const { error } = await supabase.from("medication_doses").upsert(rows, {
    onConflict: "medication_id,scheduled_date",
  });

  if (error) {
    console.error("markAllDosesTakenForToday:", error.message);
    return { error: "Could not mark all doses." };
  }

  revalidatePath("/medications");
  revalidatePath("/medications/today");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  return {};
}

export async function getTodayDoses(
  profileId: string,
  scheduledDate: string,
): Promise<{ takenMedicationIds: string[]; error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { takenMedicationIds: [] };

  const { data, error } = await supabase
    .from("medication_doses")
    .select("medication_id")
    .eq("profile_id", profileId)
    .eq("scheduled_date", scheduledDate)
    .eq("taken", true);

  if (error) {
    console.error("getTodayDoses:", error.message);
    return { takenMedicationIds: [], error: error.message };
  }

  return {
    takenMedicationIds: (data ?? []).map((r) => r.medication_id as string),
  };
}
