import Link from "next/link";
import { redirect } from "next/navigation";
import { VitalsPageClient } from "@/components/vitals/vitals-page-client";
import { createClient } from "@/lib/supabase/server";
import type { VitalRow } from "@/lib/health/vitals-stats";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function VitalsPage({ searchParams }: Props) {
  const q = await searchParams;
  const profileId = readParam(q.profileId)?.trim() ?? "";
  if (!profileId) {
    redirect("/dashboard");
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) {
    redirect("/dashboard");
  }

  const since = new Date();
  since.setDate(since.getDate() - 45);
  const { data: vitalRows } = await supabase
    .from("health_vitals")
    .select(
      "id, vital_type, measured_at, systolic, diastolic, heart_rate, blood_sugar_value, blood_sugar_unit, blood_sugar_context, notes, logged_by, logged_by_name",
    )
    .eq("profile_id", profileId)
    .gte("measured_at", since.toISOString())
    .order("measured_at", { ascending: false });

  const vitals = (vitalRows ?? []) as VitalRow[];

  return (
    <main className="min-h-full bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <Link href="/dashboard" className="text-sm font-medium text-[#45785A] hover:underline">
          ← Dashboard
        </Link>
        <header className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Health</p>
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">Vitals</h1>
          <p className="mt-2 text-[#5C6D5F]">{profile.full_name as string}</p>
        </header>

        <div className="mt-8">
          <VitalsPageClient
            profileId={profileId}
            profileName={(profile.full_name as string) ?? "Profile"}
            vitals={vitals}
            currentUserId={user.id}
          />
        </div>
      </div>
    </main>
  );
}
