import Link from "next/link";
import { NoteForm } from "@/components/notes/note-form";
import { NoteItem, type NoteItemData } from "@/components/notes/note-item";
import { NotesFeedRefresh } from "@/components/notes/notes-feed-refresh";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function NotesPage({ searchParams }: Props) {
  const params = await searchParams;
  const profileId = readParam(params.profileId)?.trim() ?? "";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let notes: NoteItemData[] = [];
  let notesError = false;

  if (profileId) {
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
  }

  const currentUserId = user?.id ?? "";
  const total = notes.length;

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <NotesFeedRefresh />
      <div className="mx-auto w-full max-w-2xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">Care notes</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Share updates and observations so everyone supporting this profile stays in sync.
        </p>

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
            <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
            {profileId && (
              <p className="text-sm font-medium text-[#45785A]">
                {total} note{total === 1 ? "" : "s"}
              </p>
            )}
          </div>

          {!profileId ? (
            <div className="rounded-xl border border-[#F2A97E]/35 bg-[#F2A97E]/10 px-4 py-5 text-sm text-[#5c3d28]">
              <p className="font-medium text-[#2d4a38]">Choose a care profile first</p>
              <p className="mt-2 leading-relaxed">
                Open the dashboard and tap <span className="font-semibold">Notes</span> on a
                profile, or add{" "}
                <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs text-[#1a2e22]">
                  ?profileId=
                </code>{" "}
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
