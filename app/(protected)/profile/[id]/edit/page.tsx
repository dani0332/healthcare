import Link from "next/link";
import { notFound } from "next/navigation";
import { EditProfileForm } from "@/components/care-profile/edit-profile-form";
import { createClient } from "@/lib/supabase/server";

type Props = {
  params: Promise<{ id: string }>;
};

export default async function EditProfileStubPage({ params }: Props) {
  const { id } = await params;
  const profileId = id?.trim() ?? "";
  if (!profileId) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) notFound();

  const { data: profile, error } = await supabase
    .from("care_profiles")
    .select("id, owner_id, full_name, date_of_birth, blood_type, medical_conditions, allergies, notes")
    .eq("id", profileId)
    .single();

  if (error || !profile || profile.owner_id !== user.id) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-3xl rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">
          Edit profile
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
          Update medical details, allergies, and notes for this care profile.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            href={`/profile/${encodeURIComponent(profileId)}`}
            className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]"
          >
            Back to profile
          </Link>
          <Link
            href="/dashboard"
            className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
          >
            Dashboard
          </Link>
        </div>

        <div className="mt-6 border-t border-[#E8E0D8] pt-6">
          <EditProfileForm
            profileId={profileId}
            initialValues={{
              fullName: (profile.full_name as string) ?? "",
              dateOfBirth: (profile.date_of_birth as string | null) ?? "",
              bloodType: (profile.blood_type as string | null) ?? "",
              medicalConditions: (profile.medical_conditions as string[] | null) ?? [],
              allergies: (profile.allergies as string[] | null) ?? [],
              notes: (profile.notes as string | null) ?? "",
            }}
          />
        </div>
      </div>
    </main>
  );
}
