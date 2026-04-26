import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { EditMedicationForm } from "@/components/medications/edit-medication-form";

type Props = {
  params: Promise<{ id: string }>;
};

type MedicationRow = {
  id: string;
  profile_id: string;
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor: string | null;
  pharmacy: string | null;
  refill_date: string | null;
  refills_remaining: number | null;
  uses: string | null;
  side_effects: string | null;
  is_active: boolean | null;
};

export default async function EditMedicationPage({ params }: Props) {
  const { id } = await params;
  const medicationId = id?.trim();
  if (!medicationId) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  const { data: medication, error: medError } = await supabase
    .from("medications")
    .select("id, profile_id, name, dosage, frequency, prescribing_doctor, pharmacy, refill_date, refills_remaining, uses, side_effects, is_active")
    .eq("id", medicationId)
    .single();

  if (medError || !medication) notFound();

  const med = medication as MedicationRow;

  const { data: profile, error: profileError } = await supabase
    .from("care_profiles")
    .select("id, owner_id, full_name")
    .eq("id", med.profile_id)
    .single();

  if (profileError || !profile || profile.owner_id !== user.id) {
    redirect("/dashboard");
  }

  const elderName = (profile.full_name as string)?.trim() || "Care profile";

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      <div className="mx-auto w-full max-w-3xl px-4 sm:px-6">
        <Link
          href={`/medications/${encodeURIComponent(medicationId)}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] transition-colors hover:text-[#1A2E22]"
        >
          <span aria-hidden>←</span>
          Back to medication
        </Link>

        <header className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
          <h1 className="mt-2 font-display text-3xl tracking-[-0.02em] text-[#1A2E22]">Edit Medication</h1>
          <p className="mt-2 text-sm text-[#5C6D5F]">
            Update details for <span className="font-semibold text-[#1A2E22]">{med.name}</span> in {elderName}&apos;s profile.
          </p>
        </header>

        <section className="mt-5 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <EditMedicationForm
            medicationId={med.id}
            initialValues={{
              name: med.name ?? "",
              dosage: med.dosage ?? "",
              frequency: med.frequency ?? "",
              prescribingDoctor: med.prescribing_doctor ?? "",
              pharmacy: med.pharmacy ?? "",
              refillDate: med.refill_date ?? "",
              refillsRemaining: med.refills_remaining ?? null,
              uses: med.uses ?? "",
              sideEffects: med.side_effects ?? "",
              isActive: med.is_active !== false,
            }}
          />
        </section>
      </div>
    </main>
  );
}
