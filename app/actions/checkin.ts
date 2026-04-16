"use server";

import { createClient } from "@/lib/supabase/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export type LogCheckinInput = {
  profileId: string;
  checkinDate: string;
  feelingScore: number;
  medicationsTaken: boolean;
  appetite: string;
  sleepQuality: string;
  mood: string;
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

function loggedByNameFromUser(user: { email?: string | null; user_metadata?: Record<string, unknown> }) {
  const meta = user.user_metadata ?? {};
  const full = typeof meta.full_name === "string" ? meta.full_name.trim() : "";
  if (full) return full;
  return user.email?.trim() || "Caregiver";
}

export async function logCheckin(input: LogCheckinInput): Promise<{ error?: string }> {
  const profileId = input.profileId.trim();
  const checkinDate = input.checkinDate.trim();
  if (!profileId || !checkinDate) return { error: "Missing profile or date." };

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!(await assertProfileOwner(supabase, profileId, user.id))) {
    return { error: "Access denied." };
  }

  const row = {
    profile_id: profileId,
    checkin_date: checkinDate,
    feeling_score: input.feelingScore,
    medications_taken: input.medicationsTaken,
    appetite: input.appetite.trim(),
    sleep_quality: input.sleepQuality.trim(),
    mood: input.mood.trim(),
    notes: input.notes.trim() || null,
    logged_by: user.id,
    logged_by_name: loggedByNameFromUser(user),
  };

  const { error } = await supabase.from("daily_checkins").upsert(row, {
    onConflict: "profile_id,checkin_date",
  });

  if (error) {
    console.error("daily_checkins upsert:", error.message);
    return {
      error:
        "Could not save check-in. Ensure daily_checkins has a unique constraint on (profile_id, checkin_date).",
    };
  }

  revalidatePath("/checkin");
  revalidatePath("/dashboard");
  revalidatePath("/report");
  return {};
}
