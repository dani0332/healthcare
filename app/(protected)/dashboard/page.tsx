import Link from "next/link";
import { signOut } from "@/app/actions/auth";
import { createClient } from "@/lib/supabase/server";
import { getBillBucket } from "@/lib/bill-buckets";
import { formatRelativeTime } from "@/lib/relative-time";

type CareProfileRow = {
  id: string;
  full_name: string;
  date_of_birth: string | null;
  blood_type: string | null;
  medical_conditions: string[] | null;
  allergies: string[] | null;
  created_at: string;
};

type MedicationRow = {
  id: string;
  profile_id: string;
  name: string;
  dosage: string | null;
  is_active: boolean | null;
};

type CircleMemberCountRow = {
  profile_id: string;
};

type AppointmentRow = {
  id: string;
  profile_id: string;
  title: string;
  appointment_date: string;
};

type DocumentCountRow = {
  profile_id: string;
};

type LatestNoteRow = {
  profile_id: string;
  content: string;
  created_at: string;
};

type BillDashRow = {
  profile_id: string;
  status: string | null;
  due_date: string;
};

function formatDate(value: string | null) {
  if (!value) return "—";
  const d = new Date(value + "T12:00:00");
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

function formatDateTime(value: string | null) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { data: profiles, error: profilesError } = await supabase
    .from("care_profiles")
    .select("id, full_name, date_of_birth, blood_type, medical_conditions, allergies, created_at")
    .order("created_at", { ascending: false });

  const list = (profiles ?? []) as CareProfileRow[];
  const hasProfiles = list.length > 0;

  const medsByProfile: Record<string, MedicationRow[]> = {};
  if (hasProfiles && !profilesError) {
    const profileIds = list.map((p) => p.id);
    const { data: medRows } = await supabase
      .from("medications")
      .select("id, profile_id, name, dosage, is_active")
      .in("profile_id", profileIds);

    for (const row of (medRows ?? []) as MedicationRow[]) {
      if (!medsByProfile[row.profile_id]) {
        medsByProfile[row.profile_id] = [];
      }
      medsByProfile[row.profile_id].push(row);
    }
  }

  const circleCountByProfile: Record<string, number> = {};
  if (hasProfiles && !profilesError) {
    const profileIds = list.map((p) => p.id);
    const { data: circleRows } = await supabase
      .from("care_circle_members")
      .select("profile_id")
      .in("profile_id", profileIds);

    for (const row of (circleRows ?? []) as CircleMemberCountRow[]) {
      circleCountByProfile[row.profile_id] =
        (circleCountByProfile[row.profile_id] ?? 0) + 1;
    }
  }

  const nextAppointmentByProfile: Record<string, AppointmentRow> = {};
  if (hasProfiles && !profilesError) {
    const profileIds = list.map((p) => p.id);
    const nowIso = new Date().toISOString();
    const { data: appointmentRows } = await supabase
      .from("appointments")
      .select("id, profile_id, title, appointment_date")
      .in("profile_id", profileIds)
      .gte("appointment_date", nowIso)
      .order("appointment_date", { ascending: true });

    for (const row of (appointmentRows ?? []) as AppointmentRow[]) {
      if (!nextAppointmentByProfile[row.profile_id]) {
        nextAppointmentByProfile[row.profile_id] = row;
      }
    }
  }

  const docCountByProfile: Record<string, number> = {};
  if (hasProfiles && !profilesError) {
    const profileIds = list.map((p) => p.id);
    const { data: docRows } = await supabase
      .from("documents")
      .select("profile_id")
      .in("profile_id", profileIds);

    for (const row of (docRows ?? []) as DocumentCountRow[]) {
      docCountByProfile[row.profile_id] = (docCountByProfile[row.profile_id] ?? 0) + 1;
    }
  }

  const latestNoteByProfile: Record<string, LatestNoteRow> = {};
  if (hasProfiles && !profilesError) {
    const profileIds = list.map((p) => p.id);
    const { data: noteRows } = await supabase
      .from("notes")
      .select("profile_id, content, created_at")
      .in("profile_id", profileIds)
      .order("created_at", { ascending: false });

    for (const row of (noteRows ?? []) as LatestNoteRow[]) {
      if (!latestNoteByProfile[row.profile_id]) {
        latestNoteByProfile[row.profile_id] = row;
      }
    }
  }

  const now = new Date();

  const overdueBillsByProfile: Record<string, number> = {};
  const dueSoonBillsByProfile: Record<string, number> = {};
  if (hasProfiles && !profilesError) {
    const profileIds = list.map((p) => p.id);
    const { data: billRows } = await supabase
      .from("bills")
      .select("profile_id, status, due_date")
      .in("profile_id", profileIds);

    for (const row of (billRows ?? []) as BillDashRow[]) {
      const bucket = getBillBucket(row, now);
      if (bucket === "overdue") {
        overdueBillsByProfile[row.profile_id] =
          (overdueBillsByProfile[row.profile_id] ?? 0) + 1;
      } else if (bucket === "dueSoon") {
        dueSoonBillsByProfile[row.profile_id] =
          (dueSoonBillsByProfile[row.profile_id] ?? 0) + 1;
      }
    }
  }

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-3xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">Dashboard</h1>
        <p className="mt-2 text-sm text-[#5c6d5f]">
          Signed in as <span className="font-medium text-[#2d4a38]">{user?.email}</span>. Your
          session locks after 15 minutes of inactivity.
        </p>

        {profilesError && (
          <p className="mt-6 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
            We could not load care profiles right now. Refresh the page or try again shortly.
          </p>
        )}

        <section className="mt-8">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <h2 className="text-lg font-semibold text-[#1a2e22]">Care profiles</h2>
            {hasProfiles && (
              <Link
                href="/profile/new"
                className="inline-flex w-fit items-center justify-center rounded-lg bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
              >
                Add profile
              </Link>
            )}
          </div>

          {!profilesError && !hasProfiles && (
            <div className="rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-[#7BAE8A]/[0.07] to-white px-6 py-12 text-center shadow-sm">
              <div
                className="mx-auto mb-4 h-1 w-14 rounded-full bg-[#F2A97E]"
                aria-hidden
              />
              <h3 className="text-xl font-semibold text-[#1a2e22]">Welcome to KinCare</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#5c6d5f]">
                You have not created a care profile yet. Add one to keep health details organized
                for someone you look after.
              </p>
              <Link
                href="/profile/new"
                className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#6a9e7a]"
              >
                Create your first profile
              </Link>
            </div>
          )}

          {hasProfiles && (
            <ul className="space-y-4">
              {list.map((profile) => {
                const conditions = profile.medical_conditions?.length ?? 0;
                const allergyCount = profile.allergies?.length ?? 0;
                const profileMeds = medsByProfile[profile.id] ?? [];
                const activeMeds = profileMeds.filter((m) => m.is_active === true);
                const activeMedCount = activeMeds.length;
                const circleMemberCount = circleCountByProfile[profile.id] ?? 0;
                const documentCount = docCountByProfile[profile.id] ?? 0;
                const overdueBillCount = overdueBillsByProfile[profile.id] ?? 0;
                const dueSoonBillCount = dueSoonBillsByProfile[profile.id] ?? 0;
                const latestNote = latestNoteByProfile[profile.id];
                const latestNoteText = latestNote?.content?.trim() ?? "";
                const notePreview = latestNoteText.slice(0, 80);
                const notePreviewSuffix = latestNoteText.length > 80 ? "…" : "";
                const lastNoteRelative = latestNote
                  ? formatRelativeTime(latestNote.created_at, now)
                  : null;
                const nextAppointment = nextAppointmentByProfile[profile.id];
                const nextAppointmentLabel = formatDateTime(nextAppointment?.appointment_date ?? null);
                return (
                  <li key={profile.id}>
                    <article className="rounded-2xl border border-[#7BAE8A]/20 bg-white p-5 shadow-sm ring-1 ring-[#7BAE8A]/5 transition hover:border-[#7BAE8A]/40">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="text-lg font-semibold text-[#1a2e22]">
                            {profile.full_name}
                          </h3>
                          <p className="mt-1 text-sm text-[#5c6d5f]">
                            Born {formatDate(profile.date_of_birth)}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          {overdueBillCount > 0 && (
                            <span
                              className="rounded-full border border-[#c45c4a]/50 bg-[#fdf4f2] px-3 py-1 text-xs font-semibold text-[#9b4336]"
                              title="Overdue bills"
                            >
                              {overdueBillCount} overdue
                            </span>
                          )}
                          {dueSoonBillCount > 0 && (
                            <span
                              className="rounded-full border border-[#F2A97E]/55 bg-[#F2A97E]/18 px-3 py-1 text-xs font-semibold text-[#8b4a24]"
                              title="Bills due within 7 days"
                            >
                              {dueSoonBillCount} due soon
                            </span>
                          )}
                          {documentCount > 0 && (
                            <span
                              className="rounded-full border border-[#45785A]/35 bg-[#7BAE8A]/15 px-3 py-1 text-xs font-semibold text-[#2d5c3d]"
                              title="Documents in vault"
                            >
                              {documentCount} doc{documentCount === 1 ? "" : "s"}
                            </span>
                          )}
                          <span
                            className="rounded-full border border-[#F2A97E]/40 bg-[#F2A97E]/12 px-3 py-1 text-xs font-semibold text-[#8b4a24]"
                            title="Care circle member count"
                          >
                            {circleMemberCount} member{circleMemberCount === 1 ? "" : "s"}
                          </span>
                          <span
                            className="rounded-full border border-[#7BAE8A]/45 bg-[#7BAE8A]/12 px-3 py-1 text-xs font-semibold text-[#2d5c3d]"
                            title="Active medications"
                          >
                            {activeMedCount} med{activeMedCount === 1 ? "" : "s"}
                          </span>
                          {profile.blood_type ? (
                            <span className="rounded-full border border-[#F2A97E]/50 bg-[#F2A97E]/15 px-3 py-1 text-xs font-semibold uppercase tracking-wide text-[#b85a2c]">
                              {profile.blood_type}
                            </span>
                          ) : (
                            <span className="rounded-full border border-[#7BAE8A]/30 bg-[#7BAE8A]/10 px-3 py-1 text-xs font-medium text-[#45785A]">
                              Blood type not set
                            </span>
                          )}
                        </div>
                      </div>
                      <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                          <dt className="text-xs font-medium uppercase tracking-wide text-[#7BAE8A]">
                            Conditions
                          </dt>
                          <dd className="mt-0.5 text-[#2d4a38]">
                            {conditions === 0
                              ? "None recorded"
                              : `${conditions} tag${conditions === 1 ? "" : "s"}`}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium uppercase tracking-wide text-[#F2A97E]">
                            Allergies
                          </dt>
                          <dd className="mt-0.5 text-[#2d4a38]">
                            {allergyCount === 0
                              ? "None recorded"
                              : `${allergyCount} tag${allergyCount === 1 ? "" : "s"}`}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-4 text-sm text-[#2d4a38]">
                        {nextAppointment && nextAppointmentLabel ? (
                          <>
                            <span className="font-semibold text-[#45785A]">Next:</span>{" "}
                            {nextAppointment.title} on {nextAppointmentLabel}
                          </>
                        ) : (
                          <>
                            <span className="font-semibold text-[#45785A]">Next:</span> No upcoming
                            appointments
                          </>
                        )}
                      </p>
                      <p className="mt-3 text-sm text-[#2d4a38]">
                        {latestNote && latestNoteText ? (
                          <>
                            <span className="font-semibold text-[#45785A]">Latest note</span>
                            {lastNoteRelative && (
                              <span className="text-[#5c6d5f]"> · {lastNoteRelative}</span>
                            )}
                            <span className="mt-1 block text-[#314d3c]">
                              “{notePreview}
                              {notePreviewSuffix}”
                            </span>
                          </>
                        ) : (
                          <span className="text-[#5c6d5f]">No notes yet for this profile.</span>
                        )}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-3">
                        <Link
                          href={`/bills?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg border-2 border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] shadow-sm hover:bg-[#7BAE8A]/10"
                        >
                          Bills
                        </Link>
                        <Link
                          href={`/notes?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg border-2 border-[#F2A97E] bg-white px-4 py-2 text-sm font-semibold text-[#b85a2c] shadow-sm hover:bg-[#F2A97E]/10"
                        >
                          Notes
                        </Link>
                        <Link
                          href={`/documents?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg border-2 border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] shadow-sm hover:bg-[#7BAE8A]/10"
                        >
                          Documents
                        </Link>
                        <Link
                          href={`/qr-card?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg border-2 border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] shadow-sm hover:bg-[#7BAE8A]/10"
                        >
                          QR Card
                        </Link>
                        <Link
                          href={`/appointments?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg border-2 border-[#F2A97E] bg-white px-4 py-2 text-sm font-semibold text-[#b85a2c] shadow-sm hover:bg-[#F2A97E]/10"
                        >
                          View appointments
                        </Link>
                        <Link
                          href={`/circle?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg border-2 border-[#7BAE8A] bg-white px-4 py-2 text-sm font-semibold text-[#45785A] shadow-sm hover:bg-[#7BAE8A]/10"
                        >
                          Manage circle
                        </Link>
                        <Link
                          href={`/medications/new?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
                        >
                          Add medication
                        </Link>
                        <Link
                          href={`/ask?profileId=${encodeURIComponent(profile.id)}`}
                          className="inline-flex items-center justify-center rounded-lg border-2 border-[#A89CC8] bg-[#A89CC8] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:bg-[#9a8db8]"
                        >
                          Ask AI
                        </Link>
                      </div>
                      {activeMeds.length > 0 && (
                        <div className="mt-4 rounded-xl border border-[#7BAE8A]/20 bg-[#7BAE8A]/[0.06] px-4 py-3">
                          <p className="text-xs font-semibold uppercase tracking-wide text-[#45785A]">
                            Active medications
                          </p>
                          <ul className="mt-2 space-y-2">
                            {activeMeds.map((med) => (
                              <li
                                key={med.id}
                                className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-[#1a2e22]"
                              >
                                <span className="font-medium">{med.name}</span>
                                <span className="text-[#5c6d5f]">
                                  {med.dosage?.trim() ? med.dosage : "Dosage not set"}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </article>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <form action={signOut} className="mt-10 border-t border-[#7BAE8A]/15 pt-8">
          <button
            type="submit"
            className="rounded-lg border border-[#2d4a38]/15 bg-[#1a2e22] px-4 py-2 text-sm font-medium text-white hover:bg-[#2d4a38]"
          >
            Sign out
          </button>
        </form>
      </div>
    </main>
  );
}
