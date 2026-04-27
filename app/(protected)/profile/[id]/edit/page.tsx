import Link from "next/link";
import { notFound } from "next/navigation";
import { EditProfileForm } from "@/components/care-profile/edit-profile-form";
import { ProfilePhotoUpload } from "@/components/care-profile/profile-photo-upload";
import { getProfilePhotoUrl } from "@/app/actions/profile-photo";
import { createClient } from "@/lib/supabase/server";

type Props = {
  params: Promise<{ id: string }>;
};

type ProfileRow = {
  id: string;
  owner_id: string;
  full_name: string | null;
  is_self: boolean | null;
  gender: string | null;
  date_of_birth: string | null;
  blood_type: string | null;
  zip_code: string | null;
  care_situation: 'independent' | 'family' | 'professional' | 'facility' | null;
  medical_conditions: string[] | null;
  allergies: string[] | null;
  notes: string | null;
  emergency_contact_name: string | null;
  emergency_contact_phone: string | null;
  emergency_contact_relationship: string | null;
  primary_care_doctor: string | null;
  primary_care_doctor_phone: string | null;
  insurance_provider: string | null;
  insurance_policy_number: string | null;
  pinned_notes: string | null;
  photo_url: string | null;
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
    .select("id, owner_id, full_name, is_self, gender, date_of_birth, blood_type, zip_code, care_situation, medical_conditions, allergies, notes, emergency_contact_name, emergency_contact_phone, emergency_contact_relationship, primary_care_doctor, primary_care_doctor_phone, insurance_provider, insurance_policy_number, pinned_notes, photo_url")
    .eq("id", profileId)
    .single();

  if (error || !profile || profile.owner_id !== user.id) {
    notFound();
  }

  const p = profile as ProfileRow;
  const photoUrl = await getProfilePhotoUrl(p.photo_url ?? null);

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
        <div className="mt-5 border-t border-[#E8E0D8] pt-5">
          <p className="mb-3 text-sm font-medium text-[#2d4a38]">Profile photo</p>
          <ProfilePhotoUpload
            profileId={profileId}
            currentPhotoUrl={photoUrl}
            elderName={p.full_name ?? 'Profile'}
          />
        </div>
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
              fullName: p.full_name ?? "",
              isSelf: Boolean(p.is_self),
              gender: p.gender ?? "",
              dateOfBirth: p.date_of_birth ?? "",
              bloodType: p.blood_type ?? "",
              zipCode: p.zip_code ?? "",
              careSituation: p.care_situation ?? "",
              medicalConditions: p.medical_conditions ?? [],
              allergies: p.allergies ?? [],
              notes: p.notes ?? "",
              emergencyContactName: p.emergency_contact_name ?? "",
              emergencyContactPhone: p.emergency_contact_phone ?? "",
              emergencyContactRelationship: p.emergency_contact_relationship ?? "",
              primaryCareDoctor: p.primary_care_doctor ?? "",
              primaryCareDoctorPhone: p.primary_care_doctor_phone ?? "",
              insuranceProvider: p.insurance_provider ?? "",
              insurancePolicyNumber: p.insurance_policy_number ?? "",
              pinnedNotes: p.pinned_notes ?? "",
            }}
          />
        </div>
      </div>
    </main>
  );
}
