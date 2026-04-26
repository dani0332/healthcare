import { DM_Sans, Lora } from "next/font/google";
import { redirect } from "next/navigation";
import { IdleTimeout } from "@/components/auth/idle-timeout";
import { ProtectedShell } from "@/components/layout/protected-shell";
import { createClient } from "@/lib/supabase/server";
import { getBillBucket, type BillBucketInput } from "@/lib/bill-buckets";
import { parseLocalDate, startOfDay } from "@/lib/parse-local-date";
import type { User } from "@supabase/supabase-js";
import { getOverdueTodoCount } from "@/app/actions/todos";
import { getDeletionStatus } from "@/app/actions/delete-account";
import { isAdmin as isAdminUser } from "@/lib/admin";

const lora = Lora({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-lora",
  display: "swap",
});

const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["300", "400", "500"],
  variable: "--font-dm-sans",
  display: "swap",
});

function firstNameFromUser(user: User) {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const full =
    typeof meta?.full_name === "string"
      ? meta.full_name
      : typeof meta?.name === "string"
        ? meta.name
        : "";
  const part = full.trim().split(/\s+/)[0];
  if (part) return part;
  const email = user.email?.split("@")[0]?.trim();
  return email || "there";
}

function initialsForUser(user: User) {
  const meta = user.user_metadata as Record<string, unknown> | undefined;
  const full =
    typeof meta?.full_name === "string"
      ? meta.full_name
      : typeof meta?.name === "string"
        ? meta.name
        : "";
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]!}${parts[1]![0]!}`.toUpperCase();
  }
  if (parts.length === 1 && parts[0]!.length >= 2) {
    return parts[0]!.slice(0, 2).toUpperCase();
  }
  const e = user.email ?? "?";
  return e.slice(0, 2).toUpperCase();
}

function greetingLine(first: string) {
  const h = new Date().getHours();
  const part = h < 12 ? "morning" : h < 17 ? "afternoon" : "evening";
  return `Good ${part}, ${first}`;
}

function refillDueThisWeek(refillDate: string | null, now: Date) {
  if (!refillDate?.trim()) return false;
  const d = parseLocalDate(refillDate.trim());
  if (Number.isNaN(d.getTime())) return false;
  const start = startOfDay(now);
  const end = new Date(start);
  end.setDate(end.getDate() + 7);
  return d >= start && d < end;
}

export default async function ProtectedLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    redirect("/login");
  }

  /* Most recently created profile first — used as default profileId for sidebar list links. */
  // Sidebar uses first profile as default. Active profile switches via ProfileSelectorNav on each page.
  // TODO: make sidebar profileId dynamic based on active profile
  const { data: profiles } = await supabase
    .from("care_profiles")
    .select("id")
    .order("created_at", { ascending: false });

  const profileIds = (profiles ?? []).map((p) => p.id as string);
  const firstProfileId = profileIds[0] ?? "";

  let overdueBills = 0;
  let refillsDueWeek = 0;
  let unreadFeedCount = 0;
  const now = new Date();

  if (profileIds.length > 0) {
    const { data: billRows } = await supabase
      .from("bills")
      .select("profile_id, status, due_date")
      .in("profile_id", profileIds);

    for (const row of billRows ?? []) {
      if (getBillBucket(row as BillBucketInput, now) === "overdue") {
        overdueBills += 1;
      }
    }

    const { data: medRows } = await supabase
      .from("medications")
      .select("refill_date, is_active")
      .in("profile_id", profileIds)
      .eq("is_active", true);

    for (const row of medRows ?? []) {
      if (refillDueThisWeek((row as { refill_date: string | null }).refill_date, now)) {
        refillsDueWeek += 1;
      }
    }

    if (firstProfileId) {
      const sevenDaysAgoIso = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
      const { count } = await supabase
        .from("notes")
        .select("*", { count: "exact", head: true })
        .eq("profile_id", firstProfileId)
        .eq("is_deleted", false)
        .neq("author_id", user.id)
        .gte("created_at", sevenDaysAgoIso);
      unreadFeedCount = count ?? 0;
    }
  }

  const overdueTodos = await getOverdueTodoCount();
  const { isScheduled: deletionScheduled, deletionDueAt } =
    await getDeletionStatus();
  const admin = await isAdminUser();

  const first = firstNameFromUser(user);
  const initials = initialsForUser(user);

  return (
    <>
      <IdleTimeout />
      <ProtectedShell
        fontClassName={`${lora.variable} ${dmSans.variable}`}
        defaultProfileId={firstProfileId}
        userEmail={user.email}
        userInitials={initials}
        greetingLine={greetingLine(first)}
        navBadges={{ overdueBills, refillsDueWeek, overdueTodos }}
        unreadFeedCount={unreadFeedCount}
        isAdmin={admin}
        deletionScheduled={deletionScheduled}
        deletionDueAt={deletionDueAt ?? null}
      >
        {children}
      </ProtectedShell>
    </>
  );
}
