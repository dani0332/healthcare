"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type LogSymptomInput = {
  profileId: string;
  symptom: string;
  severity: number;
  duration: string;
  notes: string;
  occurredAt: string;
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

export async function logSymptom(input: LogSymptomInput): Promise<{ error?: string }> {
  const profileId = input.profileId.trim();
  const symptom = input.symptom.trim();
  if (!profileId || !symptom) return { error: "Please enter a symptom." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertProfileOwner(supabase, profileId, user.id))) {
    return { error: "Access denied." };
  }

  const { error } = await supabase.from("symptom_journal").insert({
    profile_id: profileId,
    logged_by: user.id,
    logged_by_name: loggedByNameFromUser(user),
    symptom,
    severity: input.severity,
    duration: input.duration.trim() || null,
    notes: input.notes.trim() || null,
    occurred_at: input.occurredAt.trim() || new Date().toISOString(),
  });

  if (error) {
    console.error("symptom_journal insert:", error.message);
    return { error: "Could not log symptom." };
  }

  revalidatePath("/symptoms");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  return {};
}

export async function deleteSymptom(symptomId: string): Promise<{ error?: string }> {
  const id = symptomId.trim();
  if (!id) return { error: "Missing id." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: row, error: fetchErr } = await supabase
    .from("symptom_journal")
    .select("id, profile_id")
    .eq("id", id)
    .single();

  if (fetchErr || !row) return { error: "Entry not found." };
  if (!(await assertProfileOwner(supabase, row.profile_id as string, user.id))) {
    return { error: "Access denied." };
  }

  const { error } = await supabase.from("symptom_journal").delete().eq("id", id);
  if (error) {
    console.error("deleteSymptom:", error.message);
    return { error: "Could not delete entry." };
  }

  revalidatePath("/symptoms");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  return {};
}
