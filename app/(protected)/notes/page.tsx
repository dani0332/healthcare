import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NoteForm } from "@/components/notes/note-form";
import { NoteItem, type NoteItemData } from "@/components/notes/note-item";
import { NotesFeedRefresh } from "@/components/notes/notes-feed-refresh";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NotesPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/notes");
  const profileId = active.id;

  const { data: profile, error: pErr } = await supabase
    .from("care_profiles")
    .select("id, full_name, owner_id")
    .eq("id", profileId)
    .single();

  if (pErr || !profile || profile.owner_id !== user.id) redirect("/dashboard");

  const elderName = ((profile.full_name as string) ?? "").trim() || "This profile";

  let notes: NoteItemData[] = [];
  let notesError = false;

  const { data, error } = await supabase
    .from("notes")
    .select("id, author_id, author_name, content, created_at")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });

  if (error) {
    notesError = true;
  } else {
    notes = (data ?? []) as NoteItemData[];
  }

  const currentUserId = user.id;
  const total = notes.length;

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <NotesFeedRefresh />
      <div className="mx-auto w-full max-w-2xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          {elderName}&apos;s Notes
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

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
            <p className="text-sm font-medium text-[#45785A]">
              {total} note{total === 1 ? "" : "s"}
            </p>
          </div>

            <>
              <div className="rounded-xl border border-[#7BAE8A]/20 bg-white/90 p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-[#1a2e22]">Post an update</h2>
                <p className="mt-1 text-sm text-[#5c6d5f]">
                  Notes refresh automatically every 30 seconds when this page is open.
                </p>
                <div className="mt-4">
                  <NoteForm profileId={profileId} />
                </div>
              </div>

              <div className="mt-10">
                <h2 className="text-lg font-semibold text-[#1a2e22]">Feed</h2>
                {notesError ? (
                  <p className="mt-4 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
                    We could not load notes. Please refresh and try again.
                  </p>
                ) : total === 0 ? (
                  <p className="mt-4 rounded-xl border border-[#7BAE8A]/25 bg-white px-4 py-6 text-center text-sm text-[#5c6d5f]">
                    No notes yet. Be the first to add an update for the care circle.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-4">
                    {notes.map((note) => (
                      <li key={note.id}>
                        <NoteItem note={note} currentUserId={currentUserId} />
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </>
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
