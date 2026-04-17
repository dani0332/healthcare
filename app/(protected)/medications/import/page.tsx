import Link from "next/link";
import { redirect } from "next/navigation";
import { MedicationImportWizard } from "@/components/medications/import-wizard";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function MedicationImportPage({ searchParams }: Props) {
  const params = await searchParams;
  const profileId = readParam(params.profileId)?.trim() ?? "";
  if (!profileId) redirect("/dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: profileErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (profileErr || !profile || profile.owner_id !== user.id) {
    redirect("/dashboard");
  }

  const { data: activeRows } = await supabase
    .from("medications")
    .select("id, name")
    .eq("profile_id", profileId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  const existing = (activeRows ?? []).map((r) => ({
    id: r.id as string,
    name: (r.name as string) ?? "",
  }));

  const profileName = (profile.full_name as string) ?? "Profile";

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <Link
          href={`/medications?profileId=${encodeURIComponent(profileId)}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] hover:text-[#1A2E22]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to medications
        </Link>
        <header className="mt-5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Medication import</p>
          <h1 className="font-display mt-1 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            Import medications for {profileName}
          </h1>
        </header>
        <MedicationImportWizard
          profileId={profileId}
          profileName={profileName}
          existingActiveMedications={existing}
        />
      </div>
    </main>
  );
}
