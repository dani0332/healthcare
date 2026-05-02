import Link from "next/link";
import { notFound } from "next/navigation";
import { ProfileUpdatedToast } from "@/components/care-profile/profile-updated-toast";
import { getProfilePhotoUrl } from "@/app/actions/profile-photo";
import { createClient } from "@/lib/supabase/server";
import { getBillBucket } from "@/lib/bill-buckets";
import { formatRelativeTime } from "@/lib/relative-time";
import { parseLocalDate, startOfDay } from "@/lib/parse-local-date";

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

type ProfileRow = {
  id: string;
  owner_id: string;
  full_name: string;
  gender: string | null;
  date_of_birth: string | null;
  blood_type: string | null;
  medical_conditions: string[] | null;
  allergies: string[] | null;
  notes: string | null;
  photo_url?: string | null;
};

type MedicationRow = {
  id: string;
  name: string;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor: string | null;
  refill_date: string | null;
  is_active: boolean | null;
};

type AppointmentRow = {
  id: string;
  title: string;
  doctor_name: string | null;
  specialty: string | null;
  location: string | null;
  appointment_date: string;
};

type NoteRow = {
  id: string;
  author_name: string | null;
  content: string;
  created_at: string;
};

type CircleMemberRow = {
  id: string;
  full_name: string | null;
  email: string | null;
  role: string | null;
  status: string | null;
};

type DocumentCategoryRow = {
  category: string | null;
};

type BillRow = {
  status: string | null;
  due_date: string;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

function initialsFromName(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return `${parts[0]![0]!}${parts[parts.length - 1]![0]!}`.toUpperCase();
  if (parts[0]?.length) return parts[0]!.slice(0, 2).toUpperCase();
  return "?";
}

function calcAge(dob: string | null, ref: Date): number | null {
  if (!dob) return null;
  const birth = new Date(`${dob}T12:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  let age = ref.getFullYear() - birth.getFullYear();
  const m = ref.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && ref.getDate() < birth.getDate())) age -= 1;
  return age;
}

function formatDob(dob: string | null) {
  if (!dob) return "Date of birth not set";
  const d = new Date(`${dob}T12:00:00`);
  if (Number.isNaN(d.getTime())) return dob;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatGender(gender: string | null) {
  const g = (gender ?? "").toLowerCase();
  if (g === "male") return "Male";
  if (g === "female") return "Female";
  if (g === "non-binary") return "Non-binary";
  if (g === "prefer_not_to_say") return "Prefer not to say";
  return null;
}

function formatDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

function formatMonthDay(value: string) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return { day: "—", month: "—" };
  return {
    day: d.toLocaleDateString(undefined, { day: "2-digit" }),
    month: d.toLocaleDateString(undefined, { month: "short" }).toUpperCase(),
  };
}

function refillTone(refillDate: string | null, now: Date): "overdue" | "soon" | "ok" | "none" {
  if (!refillDate?.trim()) return "none";
  const d = parseLocalDate(refillDate.trim());
  if (Number.isNaN(d.getTime())) return "none";
  const today = startOfDay(now);
  if (d < today) return "overdue";
  const diff = Math.floor((d.getTime() - today.getTime()) / 86400000);
  if (diff <= 7) return "soon";
  return "ok";
}

function roleClass(role: string | null) {
  const r = (role ?? "").toLowerCase();
  if (r === "admin") return "border-[#7BAE8A]/40 bg-[#EBF4EE] text-[#2d5c3d]";
  if (r === "editor") return "border-[#89B8D4]/45 bg-[#e9f4fb] text-[#356783]";
  if (r === "caregiver") return "border-[#F2A97E]/45 bg-[#FDF0E8] text-[#8b4a24]";
  if (r === "viewer") return "border-[#A89CC8]/45 bg-[#f1edf8] text-[#6f628f]";
  return "border-[#E8E0D8] bg-[#F3EEE8] text-[#5C6D5F]";
}

function statusClass(status: string | null) {
  const s = (status ?? "").toLowerCase();
  if (s === "active") return "bg-[#EBF4EE] text-[#2d5c3d]";
  if (s === "pending") return "bg-[#FDF0E8] text-[#8b4a24]";
  return "bg-[#F3EEE8] text-[#5C6D5F]";
}

function categoryLabel(raw: string | null) {
  const key = (raw ?? "other").toLowerCase();
  if (key === "insurance") return "Insurance";
  if (key === "prescription") return "Prescriptions";
  if (key === "legal") return "Legal";
  return "Other";
}

function categoryCounts(rows: DocumentCategoryRow[]) {
  const counts = { Insurance: 0, Prescriptions: 0, Legal: 0, Other: 0 };
  for (const row of rows) {
    const label = categoryLabel(row.category);
    counts[label as keyof typeof counts] += 1;
  }
  return counts;
}

export default async function CareProfileDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  const wasUpdated = readParam(query.updated) === "1";
  const profileId = id?.trim();
  if (!profileId) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) notFound();

  const { data: profileData, error: profileError } = await supabase
    .from("care_profiles")
    .select("id, owner_id, full_name, gender, date_of_birth, blood_type, medical_conditions, allergies, notes, photo_url")
    .eq("id", profileId)
    .single();

  if (profileError || !profileData) notFound();
  const profile = profileData as ProfileRow;
  if (profile.owner_id !== user.id) notFound();

  const photoUrl = await getProfilePhotoUrl(
    (profile as { photo_url?: string | null }).photo_url ?? null
  );

  const now = new Date();
  const nowIso = now.toISOString();

  const [
    medicationsRes,
    appointmentsRes,
    notesRes,
    membersRes,
    documentsRes,
    billsRes,
  ] = await Promise.all([
    supabase
      .from("medications")
      .select("id, name, dosage, frequency, prescribing_doctor, refill_date, is_active")
      .eq("profile_id", profileId)
      .eq("is_active", true)
      .order("name", { ascending: true }),
    supabase
      .from("appointments")
      .select("id, title, doctor_name, specialty, location, appointment_date")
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
      .from("care_circle_members")
      .select("id, full_name, email, role, status")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: true }),
    supabase.from("documents").select("category").eq("profile_id", profileId),
    supabase.from("bills").select("status, due_date").eq("profile_id", profileId),
  ]);

  const medications = ((medicationsRes.data ?? []) as MedicationRow[]).filter((m) => m.is_active === true);
  const upcomingAppointments = (appointmentsRes.data ?? []) as AppointmentRow[];
  const recentNotes = (notesRes.data ?? []) as NoteRow[];
  const circleMembers = (membersRes.data ?? []) as CircleMemberRow[];
  const documentCategoryRows = (documentsRes.data ?? []) as DocumentCategoryRow[];
  const bills = (billsRes.data ?? []) as BillRow[];

  const categoryCount = categoryCounts(documentCategoryRows);
  const upcomingCount = upcomingAppointments.length;
  const memberCount = circleMembers.length;
  const documentCount = documentCategoryRows.length;

  let overdueBills = 0;
  let dueSoonBills = 0;
  for (const bill of bills) {
    const bucket = getBillBucket(bill, now);
    if (bucket === "overdue") overdueBills += 1;
    if (bucket === "dueSoon") dueSoonBills += 1;
  }

  const age = calcAge(profile.date_of_birth, now);
  const birthLabel = formatDob(profile.date_of_birth);
  const genderLabel = formatGender(profile.gender);
  const medPreview = medications.slice(0, 4);
  const notePreview = recentNotes.slice(0, 3);
  const criticalAllergies = profile.allergies ?? [];

  return (
    <main className="min-h-screen bg-[#F3EEE8] pb-12 pt-6 sm:pb-16 sm:pt-8">
      {wasUpdated ? <ProfileUpdatedToast message="Care profile updated successfully." /> : null}
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] transition-colors hover:text-[#1A2E22]"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
            <path d="M15 18l-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Back to dashboard
        </Link>

        <section className="mt-4 rounded-2xl border border-[#E8E0D8] border-t-4 border-t-[#7BAE8A] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-start lg:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-start gap-4">
                <div className="h-20 w-20 shrink-0 overflow-hidden rounded-full">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt={`${profile.full_name} profile photo`}
                      className="h-20 w-20 object-cover rounded-full"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[#EBF4EE] font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl text-[#4A7A5C]">
                      {initialsFromName(profile.full_name)}
                    </div>
                  )}
                </div>
                <div className="min-w-0">
                  <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl leading-tight tracking-[-0.02em] text-[#1A2E22] sm:text-[32px]">
                    {profile.full_name}
                  </h1>
                  <p className="mt-1 text-sm text-[#5C6D5F]">
                    {age != null ? `${age} years old` : "Age not set"}
                    {profile.date_of_birth ? ` · Born ${birthLabel}` : ""}
                  </p>
                  {profile.date_of_birth || genderLabel || profile.blood_type ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      {profile.date_of_birth ? (
                        <span className="inline-flex rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs font-medium text-[#5C6D5F]">
                          Date of birth: {birthLabel}
                        </span>
                      ) : null}
                      {genderLabel ? (
                        <span className="inline-flex rounded-full border border-[#E8E0D8] bg-[#F3EEE8] px-2.5 py-0.5 text-xs font-medium text-[#5C6D5F]">
                          Biological sex: {genderLabel}
                        </span>
                      ) : null}
                      {profile.blood_type ? (
                        <span className="inline-flex rounded-full border border-[#F2A97E]/45 bg-[#FDF0E8] px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-[#b85a2c]">
                          Blood type: {profile.blood_type}
                        </span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>

              {(profile.medical_conditions?.length ?? 0) > 0 && (
                <div className="mt-4">
                  <p className="mb-2 text-xs font-medium text-[#5C6D5F]">
                    Medical conditions
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(profile.medical_conditions ?? []).map((condition) => (
                      <span
                        key={condition}
                        className="rounded-full border border-[#7BAE8A]/25 bg-[#EBF4EE] px-3 py-1 text-xs font-medium text-[#2d5c3d]"
                      >
                        {condition}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(profile.allergies?.length ?? 0) > 0 && (
                <div className="mt-3">
                  <p className="mb-2 text-xs font-medium text-[#5C6D5F]">
                    Allergies
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(profile.allergies ?? []).map((allergy) => (
                      <span
                        key={allergy}
                        className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-medium text-[#9b4336]"
                      >
                        {allergy}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {profile.notes?.trim() && (
                <p className="mt-4 rounded-xl border border-[#E8E0D8] bg-[#F3EEE8]/60 px-4 py-3 text-sm leading-relaxed text-[#5C6D5F]">
                  {profile.notes.trim()}
                </p>
              )}
            </div>

            <div className="flex w-full flex-wrap gap-2 lg:w-auto lg:max-w-[260px] lg:flex-col">
              <Link
                href={`/profile/${encodeURIComponent(profileId)}/edit`}
                className="inline-flex items-center justify-center rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]"
              >
                Edit profile
              </Link>
              <Link
                href={`/report?profileId=${encodeURIComponent(profileId)}`}
                className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" strokeLinejoin="round" />
                  <path d="M14 2v6h6M16 13H8M16 17H8M10 9H8" strokeLinecap="round" />
                </svg>
                Generate report
              </Link>
              <Link
                href={`/qr-card?profileId=${encodeURIComponent(profileId)}`}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
              >
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
                  <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" />
                  <path d="M14 14h3v3h-3zM17 17h3v3h-3zM14 20h3" />
                </svg>
                QR Card
              </Link>
              <Link
                href={`/circle?profileId=${encodeURIComponent(profileId)}`}
                className="inline-flex items-center justify-center rounded-full border border-[#7BAE8A]/45 bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]"
              >
                Add to care circle
              </Link>
            </div>
          </div>
        </section>

        <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href={`/medications?profileId=${encodeURIComponent(profileId)}`} className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-px">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#F2A97E]">Medications</p>
            <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] mt-1 text-2xl text-[#1A2E22]">{medications.length}</p>
          </Link>
          <Link href={`/appointments?profileId=${encodeURIComponent(profileId)}`} className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-px">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#7BAE8A]">Appointments</p>
            <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] mt-1 text-2xl text-[#1A2E22]">{upcomingCount}</p>
          </Link>
          <Link href={`/documents?profileId=${encodeURIComponent(profileId)}`} className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-px">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#E8B86D]">Documents</p>
            <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] mt-1 text-2xl text-[#1A2E22]">{documentCount}</p>
          </Link>
          <Link href={`/circle?profileId=${encodeURIComponent(profileId)}`} className="rounded-2xl border border-[#E8E0D8] bg-white p-4 shadow-sm transition-all duration-200 hover:-translate-y-px">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#A89CC8]">Care Circle</p>
            <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] mt-1 text-2xl text-[#1A2E22]">{memberCount}</p>
          </Link>
        </section>

        <div className="mt-6 grid gap-6 lg:grid-cols-5">
          <div className="space-y-6 lg:col-span-3">
            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Current Medications</h2>
                <Link href={`/medications?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {medPreview.length === 0 ? (
                  <p className="text-sm text-[#5C6D5F]">No active medications recorded.</p>
                ) : (
                  medPreview.map((med) => {
                    const dosage = [med.dosage?.trim(), med.frequency?.trim()].filter(Boolean).join(" · ") || "Dosage not set";
                    const tone = refillTone(med.refill_date, now);
                    const refillClass =
                      tone === "overdue"
                        ? "border-[#c45c4a]/35 bg-[#fdf4f2] text-[#9b4336]"
                        : tone === "soon"
                          ? "border-[#F2A97E]/45 bg-[#FDF0E8] text-[#8b4a24]"
                          : "border-[#7BAE8A]/40 bg-[#EBF4EE] text-[#2d5c3d]";
                    return (
                      <div key={med.id} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                        <p className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">{med.name}</p>
                        <p className="mt-1 text-sm text-[#5C6D5F]">{dosage}</p>
                        {med.prescribing_doctor?.trim() ? (
                          <p className="mt-1 text-xs text-[#8A9A8D]">Prescriber: {med.prescribing_doctor}</p>
                        ) : null}
                        {med.refill_date ? (
                          <span className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${refillClass}`}>
                            Refill {formatDate(`${med.refill_date}T12:00:00`)}
                          </span>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href={`/medications/new?profileId=${encodeURIComponent(profileId)}`} className="rounded-full bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:opacity-95">
                  Add medication
                </Link>
                {medications.length > 4 && (
                  <Link href={`/medications?profileId=${encodeURIComponent(profileId)}`} className="rounded-full border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#F3EEE8]">
                    View all {medications.length} medications
                  </Link>
                )}
              </div>
            </section>

            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Upcoming Appointments</h2>
                <Link href={`/appointments?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {upcomingAppointments.length === 0 ? (
                  <p className="text-sm text-[#5C6D5F]">No upcoming appointments.</p>
                ) : (
                  upcomingAppointments.slice(0, 3).map((appt) => {
                    const md = formatMonthDay(appt.appointment_date);
                    return (
                      <div key={appt.id} className="flex gap-3 rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                        <div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-xl bg-white text-[#1A2E22]">
                          <span className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl leading-none">{md.day}</span>
                          <span className="text-[10px] font-semibold tracking-wide text-[#7BAE8A]">{md.month}</span>
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="font-medium text-[#1A2E22]">{appt.title}</p>
                          <p className="mt-0.5 text-sm text-[#5C6D5F]">{appt.doctor_name?.trim() || "Doctor not set"}</p>
                          <div className="mt-1 flex flex-wrap items-center gap-2">
                            {appt.specialty?.trim() ? (
                              <span className="rounded-full border border-[#F2A97E]/45 bg-[#FDF0E8] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#8b4a24]">
                                {appt.specialty}
                              </span>
                            ) : null}
                            {appt.location?.trim() ? (
                              <span className="text-xs text-[#8A9A8D]">{appt.location}</span>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="mt-4">
                <Link href={`/appointments/new?profileId=${encodeURIComponent(profileId)}`} className="rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]">
                  Add appointment
                </Link>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Recent Notes</h2>
                <Link href={`/care-feed?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {notePreview.length === 0 ? (
                  <p className="text-sm text-[#5C6D5F]">No notes yet for this profile.</p>
                ) : (
                  notePreview.map((note) => {
                    const author = note.author_name?.trim() || "Someone";
                    const initials = initialsFromName(author);
                    const content = note.content.trim();
                    const short = content.length > 120 ? `${content.slice(0, 120)}…` : content;
                    return (
                      <div key={note.id} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                        <div className="flex items-start gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
                            {initials}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#1A2E22]">{author}</p>
                            <p className="text-xs text-[#8A9A8D]">{formatRelativeTime(note.created_at, now)}</p>
                            <p className="mt-1 text-sm leading-relaxed text-[#5C6D5F]">{short}</p>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="mt-4">
                <Link href={`/care-feed?profileId=${encodeURIComponent(profileId)}`} className="rounded-full border border-[#F2A97E] bg-white px-4 py-2 text-sm font-semibold text-[#b85a2c] transition-all duration-200 hover:bg-[#FDF0E8]">
                  Add note
                </Link>
              </div>
            </section>
          </div>

          <aside className="space-y-6 lg:col-span-2">
            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Care Circle</h2>
                <Link href={`/circle?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                  Manage
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {circleMembers.length === 0 ? (
                  <p className="text-sm text-[#5C6D5F]">No members added yet.</p>
                ) : (
                  circleMembers.map((member) => {
                    const name = member.full_name?.trim() || member.email?.trim() || "Unknown";
                    return (
                      <div key={member.id} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-3">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#EBF4EE] text-xs font-semibold text-[#4A7A5C]">
                            {initialsFromName(name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-[#1A2E22]">{name}</p>
                            <div className="mt-1 flex flex-wrap items-center gap-2">
                              <span className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${roleClass(member.role)}`}>
                                {member.role ?? "member"}
                              </span>
                              <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide ${statusClass(member.status)}`}>
                                {member.status ?? "unknown"}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
              <div className="mt-4">
                <Link href={`/circle?profileId=${encodeURIComponent(profileId)}`} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]">
                  Invite member
                </Link>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Bills & Insurance</h2>
                <Link href={`/bills?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-4">
                {overdueBills > 0 ? (
                  <div className="rounded-xl border border-[#c45c4a]/35 bg-[#fdf4f2] px-4 py-3 text-sm font-medium text-[#9b4336]">
                    {overdueBills} bill{overdueBills === 1 ? "" : "s"} overdue — action needed
                  </div>
                ) : dueSoonBills > 0 ? (
                  <div className="rounded-xl border border-[#F2A97E]/45 bg-[#FDF0E8] px-4 py-3 text-sm font-medium text-[#8b4a24]">
                    {dueSoonBills} bill{dueSoonBills === 1 ? "" : "s"} due within 7 days
                  </div>
                ) : (
                  <div className="rounded-xl border border-[#7BAE8A]/35 bg-[#EBF4EE] px-4 py-3 text-sm font-medium text-[#2d5c3d]">
                    All bills up to date
                  </div>
                )}
              </div>
              <div className="mt-4">
                <Link href={`/bills?profileId=${encodeURIComponent(profileId)}`} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]">
                  Manage bills
                </Link>
              </div>
            </section>

            <section className="rounded-2xl border border-[#E8E0D8] bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg text-[#1A2E22]">Documents</h2>
                <Link href={`/documents?profileId=${encodeURIComponent(profileId)}`} className="text-sm font-medium text-[#45785A] hover:underline">
                  View all
                </Link>
              </div>
              <div className="mt-4 space-y-2 text-sm text-[#5C6D5F]">
                <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-3 py-2">
                  <span>Insurance</span>
                  <span>{categoryCount.Insurance} files</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-3 py-2">
                  <span>Prescriptions</span>
                  <span>{categoryCount.Prescriptions} files</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-3 py-2">
                  <span>Legal</span>
                  <span>{categoryCount.Legal} files</span>
                </div>
                <div className="flex items-center justify-between rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] px-3 py-2">
                  <span>Other</span>
                  <span>{categoryCount.Other} files</span>
                </div>
              </div>
              <div className="mt-4">
                <Link href={`/documents?profileId=${encodeURIComponent(profileId)}#upload`} className="rounded-full border border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] transition-all duration-200 hover:bg-[#EBF4EE]">
                  Upload document
                </Link>
              </div>
            </section>
          </aside>
        </div>

        <section className="mt-6 rounded-2xl border border-[#7BAE8A]/20 bg-[#EBF4EE] p-6">
          <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">Emergency Information</h2>
          <div className="mt-4 grid gap-6 md:grid-cols-2">
            <div>
              <p className="text-sm font-medium text-[#1A2E22]">Critical allergies</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {criticalAllergies.length > 0 ? (
                  criticalAllergies.map((allergy) => (
                    <span key={allergy} className="rounded-full border border-[#c45c4a]/30 bg-[#fdf4f2] px-3 py-1 text-xs font-medium text-[#9b4336]">
                      {allergy}
                    </span>
                  ))
                ) : (
                  <span className="text-sm text-[#5C6D5F]">No allergies recorded</span>
                )}
              </div>
            </div>
            <div className="rounded-xl border border-[#7BAE8A]/25 bg-white/70 p-4">
              <p className="text-sm leading-relaxed text-[#5C6D5F]">
                First responders can scan the QR card for instant access to this information.
              </p>
              <Link
                href={`/qr-card?profileId=${encodeURIComponent(profileId)}`}
                className="mt-3 inline-flex items-center justify-center rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition-all duration-200 hover:bg-[#4A7A5C]"
              >
                Generate QR Card
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
