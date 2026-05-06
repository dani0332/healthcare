import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/audit-log";

export const runtime = "nodejs";

function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Not authenticated.", 401);

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Invalid JSON.", 400);
  }

  const medicationId =
    typeof body === "object" && body !== null && "medicationId" in body
      ? String((body as { medicationId?: unknown }).medicationId ?? "").trim()
      : "";
  const profileId =
    typeof body === "object" && body !== null && "profileId" in body
      ? String((body as { profileId?: unknown }).profileId ?? "").trim()
      : "";
  const scheduledDate =
    typeof body === "object" && body !== null && "scheduledDate" in body
      ? String((body as { scheduledDate?: unknown }).scheduledDate ?? "").trim()
      : "";

  if (!medicationId || !profileId || !scheduledDate) {
    return jsonError("Missing required fields.", 400);
  }

  const { data: profile, error: profileErr } = await supabase
    .from("care_profiles")
    .select("owner_id")
    .eq("id", profileId)
    .single();
  if (profileErr || !profile || profile.owner_id !== user.id) {
    return jsonError("Access denied.", 403);
  }

  const { data: med, error: medErr } = await supabase
    .from("medications")
    .select("id, profile_id")
    .eq("id", medicationId)
    .single();
  if (medErr || !med || med.profile_id !== profileId) {
    return jsonError("Medication not found.", 404);
  }

  const { error } = await supabase.from("medication_doses").upsert(
    {
      medication_id: medicationId,
      profile_id: profileId,
      scheduled_date: scheduledDate,
      taken: true,
      skipped: false,
      skip_reason: null,
      notes: null,
      taken_at: new Date().toISOString(),
      logged_by: user.id,
    },
    { onConflict: "medication_id,scheduled_date" },
  );

  if (error) {
    console.error("log-dose upsert error:", error.message);
    return jsonError("Could not record dose.", 500);
  }

  await logAuditEvent({
    action: "log_dose",
    resourceType: "dose",
    profileId,
  });

  return NextResponse.json({ success: true });
}
