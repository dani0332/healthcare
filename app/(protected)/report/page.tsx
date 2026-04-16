import Link from "next/link";
import { redirect } from "next/navigation";
import { PrintReportButton } from "@/components/report/print-report-button";
import { createClient } from "@/lib/supabase/server";
import { adherenceForDay, type DoseRow } from "@/lib/health/dose-adherence";
import { addDaysYmd, formatLocalYmd } from "@/lib/parse-local-date";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ReportPage({ searchParams }: Props) {
  const q = await searchParams;
  const profileId = readParam(q.profileId)?.trim() ?? "";
  if (!profileId) redirect("/dashboard");

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, date_of_birth, blood_type, owner_id, notes")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const now = new Date();
  const todayYmd = formatLocalYmd(now);
  const startYmd = addDaysYmd(todayYmd, -29);

  const [{ data: meds }, { data: doses }, { data: vitals }, { data: symptoms }, { data: appts }, { data: notes }] =
    await Promise.all([
      supabase.from("medications").select("id, prescribing_doctor").eq("profile_id", profileId).eq("is_active", true),
      supabase
        .from("medication_doses")
        .select("medication_id, scheduled_date, taken")
        .eq("profile_id", profileId)
        .gte("scheduled_date", startYmd)
        .lte("scheduled_date", todayYmd),
      supabase
        .from("health_vitals")
        .select("vital_type, measured_at, systolic, diastolic, heart_rate, blood_sugar_value, blood_sugar_unit, blood_sugar_context, notes")
        .eq("profile_id", profileId)
        .gte("measured_at", new Date(`${startYmd}T00:00:00`).toISOString())
        .order("measured_at", { ascending: false }),
      supabase
        .from("symptom_journal")
        .select("symptom, severity, duration, notes, occurred_at")
        .eq("profile_id", profileId)
        .gte("occurred_at", new Date(`${startYmd}T00:00:00`).toISOString())
        .order("occurred_at", { ascending: false }),
      supabase
        .from("appointments")
        .select("title, doctor_name, appointment_date, location")
        .eq("profile_id", profileId)
        .gte("appointment_date", new Date(`${startYmd}T00:00:00`).toISOString())
        .lte("appointment_date", now.toISOString())
        .order("appointment_date", { ascending: false }),
      supabase
        .from("notes")
        .select("content, author_name, created_at")
        .eq("profile_id", profileId)
        .gte("created_at", new Date(`${startYmd}T00:00:00`).toISOString())
        .order("created_at", { ascending: false })
        .limit(20),
    ]);

  const medIds = (meds ?? []).map((m) => m.id as string);
  const primaryDoctor =
    (meds ?? []).map((m) => (m as { prescribing_doctor: string | null }).prescribing_doctor).find((d) => d?.trim()) ??
    "—";

  const doseRows = (doses ?? []) as DoseRow[];
  const adherenceDays: { ymd: string; label: string }[] = [];
  for (let i = 29; i >= 0; i--) {
    const ymd = addDaysYmd(todayYmd, -i);
    const status = adherenceForDay(ymd, todayYmd, medIds, doseRows);
    const label = status === "full" ? "All taken" : status === "partial" ? "Partial" : "None / missing";
    adherenceDays.push({ ymd, label });
  }

  const generated = now.toLocaleString(undefined, {
    dateStyle: "long",
    timeStyle: "short",
  });
  const generatedBy = user.email ?? "KinCare user";

  const dob = profile.date_of_birth
    ? new Date(`${profile.date_of_birth}T12:00:00`).toLocaleDateString(undefined, { dateStyle: "long" })
    : "—";

  return (
    <main className="min-h-full bg-[#F3EEE8] pb-12 pt-6 print:bg-white print:pb-4 print:pt-4 sm:pb-16 sm:pt-8">
      <div className="mx-auto max-w-3xl px-4 print:max-w-none print:px-8 sm:px-6">
        <div className="print:hidden">
          <Link href={`/profile/${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
            ← Profile
          </Link>
        </div>

        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 print:mb-4">
          <h1 className="font-display text-2xl font-medium text-[#1A2E22] print:text-3xl">Doctor visit report</h1>
          <PrintReportButton />
        </div>

        <article id="kincare-health-report" className="space-y-8 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm print:border-0 print:shadow-none sm:p-8">
          <header className="border-b border-[#E8E0D8] pb-6">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">KinCare</p>
            <h2 className="font-display mt-2 text-2xl text-[#1A2E22]">{profile.full_name as string}</h2>
            <dl className="mt-4 grid gap-2 text-sm text-[#5C6D5F] sm:grid-cols-2">
              <div>
                <dt className="font-medium text-[#1A2E22]">Date of birth</dt>
                <dd>{dob}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#1A2E22]">Blood type</dt>
                <dd>{profile.blood_type ?? "—"}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#1A2E22]">Primary doctor (from meds)</dt>
                <dd>{primaryDoctor}</dd>
              </div>
              <div>
                <dt className="font-medium text-[#1A2E22]">Report generated</dt>
                <dd>
                  {generated} · {generatedBy}
                </dd>
              </div>
            </dl>
            {profile.notes?.trim() ? (
              <p className="mt-4 rounded-xl bg-[#F3EEE8] p-3 text-sm text-[#5C6D5F]">
                <span className="font-medium text-[#1A2E22]">Profile notes: </span>
                {profile.notes.trim()}
              </p>
            ) : null}
          </header>

          <section>
            <h3 className="font-display text-lg text-[#1A2E22]">Medication adherence (30 days)</h3>
            <p className="mt-1 text-xs text-[#8A9A8D]">Summary per day for active medications.</p>
            <ul className="mt-3 max-h-48 overflow-y-auto text-sm print:max-h-none">
              {adherenceDays.map((d) => (
                <li key={d.ymd} className="flex justify-between border-b border-[#F3EEE8] py-1">
                  <span>{d.ymd}</span>
                  <span>{d.label}</span>
                </li>
              ))}
            </ul>
          </section>

          <section>
            <h3 className="font-display text-lg text-[#1A2E22]">Vitals (last 30 days)</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {(vitals ?? []).length === 0 ? (
                <li className="text-[#8A9A8D]">No vitals logged.</li>
              ) : (
                (vitals ?? []).map((v, i) => (
                  <li key={i} className="border-b border-[#F3EEE8] py-2">
                    <span className="font-medium">{(v as { vital_type: string }).vital_type}</span> ·{" "}
                    {new Date((v as { measured_at: string }).measured_at).toLocaleString()}
                    {(v as { vital_type: string }).vital_type === "blood_pressure" ? (
                      <span>
                        {" "}
                        — {(v as { systolic: number | null }).systolic}/{(v as { diastolic: number | null }).diastolic}{" "}
                        mmHg
                      </span>
                    ) : null}
                    {(v as { vital_type: string }).vital_type === "blood_sugar" ? (
                      <span>
                        {" "}
                        — {(v as { blood_sugar_value: number | null }).blood_sugar_value}{" "}
                        {(v as { blood_sugar_unit: string | null }).blood_sugar_unit}
                      </span>
                    ) : null}
                    {(v as { notes: string | null }).notes?.trim() ? (
                      <span className="block text-[#5C6D5F]">{(v as { notes: string | null }).notes}</span>
                    ) : null}
                  </li>
                ))
              )}
            </ul>
          </section>

          <section>
            <h3 className="font-display text-lg text-[#1A2E22]">Symptoms</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {(symptoms ?? []).length === 0 ? (
                <li className="text-[#8A9A8D]">None recorded.</li>
              ) : (
                (symptoms ?? []).map((s, i) => (
                  <li key={i} className="border-b border-[#F3EEE8] py-2">
                    <span className="font-medium">{(s as { symptom: string }).symptom}</span> (severity{" "}
                    {(s as { severity: number }).severity}) · {new Date((s as { occurred_at: string }).occurred_at).toLocaleString()}
                    {(s as { notes: string | null }).notes?.trim() ? (
                      <span className="block text-[#5C6D5F]">{(s as { notes: string | null }).notes}</span>
                    ) : null}
                  </li>
                ))
              )}
            </ul>
          </section>

          <section>
            <h3 className="font-display text-lg text-[#1A2E22]">Past appointments (in window)</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {(appts ?? []).length === 0 ? (
                <li className="text-[#8A9A8D]">None in the last 30 days.</li>
              ) : (
                (appts ?? []).map((a, i) => (
                  <li key={i}>
                    {(a as { title: string }).title} · {new Date((a as { appointment_date: string }).appointment_date).toLocaleString()}
                    {(a as { doctor_name: string | null }).doctor_name ? ` · ${(a as { doctor_name: string | null }).doctor_name}` : ""}
                  </li>
                ))
              )}
            </ul>
          </section>

          <section>
            <h3 className="font-display text-lg text-[#1A2E22]">Care circle notes</h3>
            <ul className="mt-3 space-y-2 text-sm">
              {(notes ?? []).length === 0 ? (
                <li className="text-[#8A9A8D]">No notes in this period.</li>
              ) : (
                (notes ?? []).map((n, i) => (
                  <li key={i} className="border-b border-[#F3EEE8] py-2">
                    <span className="text-xs text-[#8A9A8D]">
                      {(n as { author_name: string | null }).author_name ?? "Someone"} ·{" "}
                      {new Date((n as { created_at: string }).created_at).toLocaleString()}
                    </span>
                    <p className="mt-1 text-[#5C6D5F]">{(n as { content: string }).content}</p>
                  </li>
                ))
              )}
            </ul>
          </section>

          <footer className="border-t border-[#E8E0D8] pt-6 text-center text-xs text-[#8A9A8D]">
            <p>KinCare · Private family health organizer</p>
            <p className="mt-2">For reference only. Consult your doctor for medical advice.</p>
          </footer>
        </article>
      </div>
    </main>
  );
}
