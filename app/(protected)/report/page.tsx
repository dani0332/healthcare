import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppointmentsSection } from "@/components/report/appointments-section";
import { MedicationsSection } from "@/components/report/medications-section";
import { NotesSection } from "@/components/report/notes-section";
import { ReportDisclaimer } from "@/components/report/report-disclaimer";
import { ReportInteractionsSection } from "@/components/report/interactions-section";
import { ReportPatientSummaryCard, ReportPrintBanner, ReportScreenHeading } from "@/components/report/report-header";
import { SymptomsSection } from "@/components/report/symptoms-section";
import { VitalsSection } from "@/components/report/vitals-section";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { computeMedicationAdherence, type ActiveMed, type DoseSlice } from "@/lib/health/report-metrics";
import { checkDrugInteractions } from "@/lib/fda-interactions";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import type { VitalRow } from "@/lib/health/vitals-stats";
import { addDaysYmd, formatLocalYmd } from "@/lib/parse-local-date";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function calcAge(dob: string | null, ref: Date): string | null {
  if (!dob) return null;
  const birth = new Date(`${dob}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  let age = ref.getFullYear() - birth.getFullYear();
  const m = ref.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < birth.getDate())) age -= 1;
  return `${age} years old`;
}

export default async function ReportPage({ searchParams }: Props) {
  const q = await searchParams;
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profileRows } = await supabase
    .from("care_profiles")
    .select("id, full_name, date_of_birth")
    .eq("owner_id", user.id)
    .order("full_name", { ascending: true });

  const profiles = (profileRows ?? []).map((p) => ({
    id: p.id as string,
    full_name: p.full_name as string,
    date_of_birth: (p.date_of_birth as string | null) ?? null,
  }));

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/report");
  const profileId = active.id;

  const now = new Date();
  const todayYmd = formatLocalYmd(now);
  const startYmd = addDaysYmd(todayYmd, -29);
  const startIso = new Date(`${startYmd}T00:00:00`).toISOString();
  const nowIso = now.toISOString();

  const startDateLabel = new Date(`${startYmd}T12:00:00`).toLocaleDateString(undefined, {
    month: "long",
    day: "numeric",
    year: "numeric",
  });
  const endDateLabel = now.toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" });
  const dateRangeLabel = `Last 30 days — ${startDateLabel} — ${endDateLabel}`;

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, date_of_birth, blood_type, medical_conditions, allergies, notes, owner_id")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const elderName = (profile.full_name as string) ?? "Profile";

  const [
    medsRes,
    dosesRes,
    vitalsRes,
    symptomsRes,
    upcomingApptsRes,
    notesRes,
    { data: billRows },
    { data: contactRows },
    { data: todoRows },
    { data: documentRows },
    { data: circleRows },
  ] = await Promise.all([
    supabase
      .from("medications")
      .select("id, name, dosage, frequency, prescribing_doctor, refill_date, is_active")
      .eq("profile_id", profileId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("medication_doses")
      .select("medication_id, scheduled_date, taken")
      .eq("profile_id", profileId)
      .gte("scheduled_date", startYmd)
      .lte("scheduled_date", todayYmd),
    supabase
      .from("health_vitals")
      .select(
        "id, vital_type, measured_at, systolic, diastolic, heart_rate, blood_sugar_value, blood_sugar_unit, blood_sugar_context, notes, logged_by, logged_by_name",
      )
      .eq("profile_id", profileId)
      .gte("measured_at", startIso)
      .order("measured_at", { ascending: false }),
    supabase
      .from("symptom_journal")
      .select("id, symptom, severity, duration, notes, occurred_at")
      .eq("profile_id", profileId)
      .gte("occurred_at", startIso)
      .order("occurred_at", { ascending: false }),
    supabase
      .from("appointments")
      .select("id, title, doctor_name, specialty, location, appointment_date, notes")
      .eq("profile_id", profileId)
      .gte("appointment_date", nowIso)
      .order("appointment_date", { ascending: true })
      .limit(3),
    supabase
      .from("notes")
      .select("id, author_name, content, created_at")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("bills")
      .select("id, payee, amount, due_date, status, category, notes")
      .eq("profile_id", profileId)
      .order("due_date", { ascending: false })
      .limit(50),
    supabase
      .from("contacts")
      .select("first_name, last_name, organization, title, phone, email, category, notes")
      .eq("owner_id", user.id)
      .order("category", { ascending: true })
      .limit(100),
    supabase
      .from("todos")
      .select("title, description, priority, status, assigned_to_name, due_date, completed_at")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("documents")
      .select("name, category, description, created_at")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: false })
      .limit(100),
    supabase
      .from("care_circle_members")
      .select("full_name, email, role, status")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: true }),
  ]);

  const medications = (medsRes.data ?? []) as {
    id: string;
    name: string;
    dosage: string | null;
    frequency: string | null;
    prescribing_doctor: string | null;
    refill_date: string | null;
  }[];

  const activeMeds: ActiveMed[] = medications.map((m) => ({
    id: m.id,
    name: m.name,
    dosage: m.dosage,
  }));

  const doseSlices = (dosesRes.data ?? []) as DoseSlice[];
  const adherence = computeMedicationAdherence(activeMeds, doseSlices, startYmd, todayYmd);

  const primaryDoctor =
    medications.map((m) => m.prescribing_doctor?.trim()).find((d) => d) ??
    "— (add prescribing doctor on medications)";

  const interactionWarnings =
    medications.length >= 2
      ? await checkDrugInteractions(medications.slice(0, 8).map((m) => ({ id: m.id, name: m.name })))
      : [];

  const vitals = (vitalsRes.data ?? []) as VitalRow[];
  const bpRows = vitals.filter((v) => v.vital_type === "blood_pressure");
  const bsRows = vitals.filter((v) => v.vital_type === "blood_sugar");

  const symptoms = symptomsRes.data ?? [];
  const upcoming = upcomingApptsRes.data ?? [];
  const notes = notesRes.data ?? [];

  const dobRaw = profile.date_of_birth as string | null;
  const dobLabel = dobRaw
    ? new Date(`${dobRaw}T12:00:00`).toLocaleDateString(undefined, { dateStyle: "long" })
    : "—";
  const ageLabel = calcAge(dobRaw, now);

  const generatedAtLabel = now.toLocaleString(undefined, {
    dateStyle: "long",
    timeStyle: "short",
  });
  const generatedBy = user.email?.trim() || "KinCare user";

  const medicalConditions = (profile.medical_conditions as string[] | null)?.filter(Boolean) ?? [];
  const allergies = (profile.allergies as string[] | null)?.filter(Boolean) ?? [];

  const profileSelectorSlot =
    profiles.length > 1 ? (
      <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
        <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
      </Suspense>
    ) : null;

  return (
    <main className="kincare-report min-h-screen bg-[#F3EEE8] pb-12 pt-6 print:bg-white sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-4xl px-4 print:max-w-none print:px-0 sm:px-6">
        <ReportScreenHeading
          elderName={elderName}
          profileId={profileId}
          dateRangeLabel={dateRangeLabel}
          profileSelector={profileSelectorSlot}
        />

        <article id="kincare-health-report" className="health-report-article mt-8 space-y-6 print:mt-0">
          <ReportPrintBanner elderName={elderName} dateRangeLabel={dateRangeLabel} />

          <ReportPatientSummaryCard
            elderName={elderName}
            summary={{
              dateOfBirthLabel: `Date of birth: ${dobLabel}`,
              ageLabel,
              bloodType: (profile.blood_type as string | null) ?? null,
              medicalConditions,
              allergies,
              primaryDoctor,
              notes: (profile.notes as string | null) ?? null,
              generatedAtLabel,
              generatedBy,
            }}
          />

          <MedicationsSection
            medications={medications}
            overallPct={adherence.overallPct}
            scheduledTotal={adherence.scheduledTotal}
            takenTotal={adherence.takenTotal}
            perMed={adherence.perMed}
            now={now}
          />

          <ReportInteractionsSection interactions={interactionWarnings} />

          <VitalsSection bpRows={bpRows} bsRows={bsRows} dateRangeLabel={dateRangeLabel} />

          <SymptomsSection symptoms={symptoms} />

          <AppointmentsSection appointments={upcoming} />

          <NotesSection notes={notes} />

          {/* Bills Section */}
          {billRows && billRows.length > 0 ? (
            <section className="mt-8 print:mt-6">
              <h2 className="font-display mb-4 border-b border-[#E8E0D8] pb-2 text-xl text-[#1A2E22]">
                Bills & Insurance
              </h2>
              <div className="space-y-2">
                {billRows.map((bill: { id: string; payee: string; amount: number | null; due_date: string | null; status: string; category: string | null; notes: string | null }) => (
                  <div key={bill.id} className="flex items-start justify-between gap-4 rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm print:border-gray-200">
                    <div>
                      <p className="font-medium text-[#1A2E22]">{bill.payee}</p>
                      {bill.category ? <p className="text-[#5C6D5F]">{bill.category}</p> : null}
                      {bill.notes ? <p className="mt-1 text-xs text-[#8A9A8D]">{bill.notes}</p> : null}
                    </div>
                    <div className="shrink-0 text-right">
                      {bill.amount != null ? (
                        <p className="font-semibold text-[#1A2E22]">${Number(bill.amount).toFixed(2)}</p>
                      ) : null}
                      {bill.due_date ? (
                        <p className="text-xs text-[#5C6D5F]">Due {new Date(bill.due_date + "T00:00:00").toLocaleDateString()}</p>
                      ) : null}
                      <p className="mt-0.5 text-xs capitalize text-[#8A9A8D]">{bill.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Care Circle Section */}
          {circleRows && circleRows.length > 0 ? (
            <section className="mt-8 print:mt-6">
              <h2 className="font-display mb-4 border-b border-[#E8E0D8] pb-2 text-xl text-[#1A2E22]">
                Care Circle
              </h2>
              <div className="space-y-2">
                {circleRows.map((member: { full_name: string; email: string; role: string; status: string }, i: number) => (
                  <div key={i} className="flex items-center justify-between gap-4 rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm print:border-gray-200">
                    <div>
                      <p className="font-medium text-[#1A2E22]">{member.full_name}</p>
                      <p className="text-[#5C6D5F]">{member.email}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="capitalize text-[#5C6D5F]">{member.role}</p>
                      <p className="text-xs capitalize text-[#8A9A8D]">{member.status}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* To-Dos Section */}
          {todoRows && todoRows.length > 0 ? (
            <section className="mt-8 print:mt-6">
              <h2 className="font-display mb-4 border-b border-[#E8E0D8] pb-2 text-xl text-[#1A2E22]">
                Care To-Dos
              </h2>
              <div className="space-y-2">
                {todoRows.map((todo: { title: string; description: string | null; priority: string; status: string; assigned_to_name: string | null; due_date: string | null; completed_at: string | null }, i: number) => (
                  <div key={i} className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm print:border-gray-200">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#1A2E22]">{todo.title}</p>
                        {todo.description ? <p className="mt-1 text-[#5C6D5F]">{todo.description}</p> : null}
                        {todo.assigned_to_name ? (
                          <p className="mt-1 text-xs text-[#8A9A8D]">Assigned to: {todo.assigned_to_name}</p>
                        ) : null}
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="capitalize text-[#5C6D5F]">{todo.priority} priority</p>
                        <p className="text-xs capitalize text-[#8A9A8D]">{todo.status.replace("_", " ")}</p>
                        {todo.due_date ? (
                          <p className="text-xs text-[#8A9A8D]">Due {new Date(todo.due_date + "T00:00:00").toLocaleDateString()}</p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Documents Section */}
          {documentRows && documentRows.length > 0 ? (
            <section className="mt-8 print:mt-6">
              <h2 className="font-display mb-4 border-b border-[#E8E0D8] pb-2 text-xl text-[#1A2E22]">
                Documents on File
              </h2>
              <div className="space-y-2">
                {documentRows.map((doc: { name: string; category: string | null; description: string | null; created_at: string }, i: number) => (
                  <div key={i} className="flex items-start justify-between gap-4 rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm print:border-gray-200">
                    <div>
                      <p className="font-medium text-[#1A2E22]">{doc.name}</p>
                      {doc.description ? <p className="text-[#5C6D5F]">{doc.description}</p> : null}
                    </div>
                    <div className="shrink-0 text-right">
                      {doc.category ? <p className="capitalize text-[#5C6D5F]">{doc.category}</p> : null}
                      <p className="text-xs text-[#8A9A8D]">{new Date(doc.created_at).toLocaleDateString()}</p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {/* Contacts Section */}
          {contactRows && contactRows.length > 0 ? (
            <section className="mt-8 print:mt-6">
              <h2 className="font-display mb-4 border-b border-[#E8E0D8] pb-2 text-xl text-[#1A2E22]">
                Contacts
              </h2>
              <div className="space-y-2">
                {contactRows.map((contact: { first_name: string; last_name: string | null; organization: string | null; title: string | null; phone: string | null; email: string | null; category: string; notes: string | null }, i: number) => (
                  <div key={i} className="rounded-xl border border-[#E8E0D8] bg-white px-4 py-3 text-sm print:border-gray-200">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="font-medium text-[#1A2E22]">
                          {[contact.first_name, contact.last_name].filter(Boolean).join(" ")}
                        </p>
                        {contact.title || contact.organization ? (
                          <p className="text-[#5C6D5F]">
                            {[contact.title, contact.organization].filter(Boolean).join(" · ")}
                          </p>
                        ) : null}
                        {contact.phone ? <p className="text-[#5C6D5F]">{contact.phone}</p> : null}
                        {contact.email ? <p className="text-[#5C6D5F]">{contact.email}</p> : null}
                        {contact.notes ? <p className="mt-1 text-xs text-[#8A9A8D]">{contact.notes}</p> : null}
                      </div>
                      <p className="shrink-0 text-xs capitalize text-[#8A9A8D]">
                        {contact.category.replace("_", " ")}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <ReportDisclaimer />
        </article>
      </div>
    </main>
  );
}
