import Link from "next/link";
import { InviteForm } from "@/components/circle/invite-form";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type CircleMemberRow = {
  id: string;
  created_at: string;
  profile_id: string;
  user_id: string | null;
  email: string | null;
  full_name: string | null;
  role: string | null;
  status: string | null;
};

function roleBadgeClass(role: string | null) {
  const r = (role ?? "").toLowerCase();
  if (r === "admin") return "border-[#45785A]/40 bg-[#45785A]/15 text-[#2d4a38]";
  if (r === "editor") return "border-[#7BAE8A]/50 bg-[#7BAE8A]/15 text-[#2d5c3d]";
  if (r === "caregiver") return "border-[#F2A97E]/50 bg-[#F2A97E]/15 text-[#8b4a24]";
  if (r === "viewer") return "border-slate-300 bg-slate-100 text-slate-700";
  return "border-[#7BAE8A]/30 bg-[#7BAE8A]/10 text-[#2d4a38]";
}

function statusBadgeClass(status: string | null) {
  const s = (status ?? "").toLowerCase();
  if (s === "pending") {
    return "border-[#F2A97E]/55 bg-[#F2A97E]/18 text-[#8b4a24]";
  }
  if (s === "active") {
    return "border-[#7BAE8A]/55 bg-[#7BAE8A]/20 text-[#2d5c3d]";
  }
  return "border-slate-300 bg-slate-100 text-slate-600";
}

export default async function CirclePage({ searchParams }: Props) {
  const params = await searchParams
  const profileId = readParam(params.profileId)?.trim() ?? "";

  const supabase = await createClient();

  let members: CircleMemberRow[] = [];
  let membersError = false;

  if (profileId) {
    const { data, error } = await supabase
      .from("care_circle_members")
      .select("id, created_at, profile_id, user_id, email, full_name, role, status")
      .eq("profile_id", profileId)
      .order("created_at", { ascending: true });

    if (error) {
      membersError = true;
    } else {
      members = (data ?? []) as CircleMemberRow[];
    }
  }

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-2xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">
          Care circle
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Invite family or helpers, assign roles, and keep everyone on the same page.
        </p>

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-8 h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />

          {!profileId ? (
            <div className="rounded-xl border border-[#F2A97E]/35 bg-[#F2A97E]/10 px-4 py-5 text-sm text-[#5c3d28]">
              <p className="font-medium text-[#2d4a38]">Select a care profile</p>
              <p className="mt-2 leading-relaxed">
                Open the dashboard and choose <span className="font-semibold">Manage circle</span>{' '}
                on a profile, or add{' '}
                <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs text-[#1a2e22]">
                  ?profileId=
                </code>{' '}
                to the URL.
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6a9e7a]"
              >
                Go to dashboard
              </Link>
            </div>
          ) : (
            <>
              <h2 className="text-lg font-semibold text-[#1a2e22]">Members</h2>
              {membersError ? (
                <p className="mt-4 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
                  We could not load the care circle for this profile. Try refreshing the page.
                </p>
              ) : members.length === 0 ? (
                <p className="mt-4 text-sm text-[#5c6d5f]">
                  No one has been invited yet. Send an invitation below to add the first member.
                </p>
              ) : (
                <ul className="mt-4 space-y-3">
                  {members.map((m) => (
                    <li
                      key={m.id}
                      className="rounded-xl border border-[#7BAE8A]/20 bg-white/90 px-4 py-3 shadow-sm"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-[#1a2e22]">
                            {m.full_name?.trim() || "Name not set"}
                          </p>
                          <p className="mt-0.5 text-sm text-[#5c6d5f]">
                            {m.email?.trim() || "—"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${roleBadgeClass(m.role)}`}
                          >
                            {m.role ?? "—"}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${statusBadgeClass(m.status)}`}
                          >
                            {m.status ?? "—"}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}

              <div className="mt-10 border-t border-[#7BAE8A]/20 pt-8">
                <h2 className="text-lg font-semibold text-[#1a2e22]">Invite someone</h2>
                <p className="mt-1 text-sm text-[#5c6d5f]">
                  They will receive access according to the role you choose once they accept.
                </p>
                <div className="mt-6">
                  <InviteForm profileId={profileId} />
                </div>
              </div>
            </>
          )}
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link
            href="/dashboard"
            className="font-medium text-[#45785A] underline-offset-2 hover:underline"
          >
            Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
