import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NotesFeedRefresh } from "@/components/notes/notes-feed-refresh";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { CareFeedHubClient } from "@/components/care-feed/care-feed-hub-client";
import { getLabels } from "@/lib/mode-labels";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CareFeedPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/care-feed");
  const profileId = active.id;

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id, is_self")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const elderName = ((profile.full_name as string) ?? "").trim() || "This profile";
  const firstName = elderName.split(/\s+/)[0] ?? "Profile";
  const labels = getLabels({
    firstName,
    isSelf: Boolean((profile as { is_self?: boolean | null }).is_self),
  });
  const profileOwnerId = profile.owner_id as string;

  const { data: notesRows } = await supabase
    .from("notes")
    .select("id, profile_id, parent_id, depth, is_pinned, is_deleted, author_id, author_name, content, created_at, updated_at")
    .eq("profile_id", profileId)
    .order("is_pinned", { ascending: false })
    .order("created_at", { ascending: false });

  const notes = (notesRows ?? []) as {
    id: string
    profile_id: string
    parent_id: string | null
    depth: number
    is_pinned: boolean
    is_deleted: boolean
    author_id: string
    author_name: string | null
    content: string
    created_at: string
    updated_at: string | null
  }[];

  const authorIds = Array.from(new Set(notes.map((n) => n.author_id)));
  const roleByUser = new Map<string, string | null>();
  if (authorIds.length > 0) {
    const { data: memberRows } = await supabase
      .from("care_circle_members")
      .select("user_id, role")
      .eq("profile_id", profileId)
      .in("user_id", authorIds);
    for (const row of memberRows ?? []) {
      roleByUser.set((row as { user_id: string }).user_id, (row as { role: string | null }).role);
    }
  }

  const currentUserRole =
    user.id === profileOwnerId ? "admin" : roleByUser.get(user.id) ?? null;
  const isAdmin = currentUserRole === "admin";
  const currentUserName =
    (typeof user.user_metadata?.full_name === "string" ? user.user_metadata.full_name.trim() : "") ||
    user.email ||
    "Care Team Member";

  const notesWithRole = notes.map((n) => ({
    ...n,
    author_role:
      n.author_id === profileOwnerId
        ? "admin"
        : roleByUser.get(n.author_id) ?? "family",
  }));

  const { data: visibility } = await supabase
    .from("qr_visibility")
    .select("well_wishes_enabled, public_slug")
    .eq("profile_id", profileId)
    .single();

  const { data: pendingWishes } = isAdmin
    ? await supabase
        .from("well_wishes")
        .select("id, sender_name, sender_email, message, created_at")
        .eq("profile_id", profileId)
        .eq("status", "pending")
        .order("created_at", { ascending: false })
    : { data: [] };

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <NotesFeedRefresh />
      <div className="mx-auto w-full max-w-2xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          {labels.careFeed}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Share updates and observations so everyone supporting this profile stays in sync.
        </p>

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        <CareFeedHubClient
          profileId={profileId}
          currentUserId={user.id}
          currentUserName={currentUserName}
          currentUserRole={currentUserRole}
          isAdmin={isAdmin}
          initialNotes={notesWithRole}
          initialWellWishesEnabled={Boolean(visibility?.well_wishes_enabled)}
          initialPublicSlug={(visibility?.public_slug as string | null) ?? null}
          emptyMessage={
            (profile as { is_self?: boolean | null }).is_self
              ? "No posts in your care feed yet"
              : `No posts in ${firstName}'s care feed yet`
          }
          initialPendingWishes={(pendingWishes ?? []) as {
            id: string
            sender_name: string
            sender_email: string | null
            message: string
            created_at: string
          }[]}
        />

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
