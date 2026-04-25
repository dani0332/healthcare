import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { DocumentRowActions } from "@/components/documents/document-row-actions";
import { UploadForm } from "@/components/documents/upload-form";
import { ProfileSelectorNav } from "@/components/shared/profile-selector";
import { createClient } from "@/lib/supabase/server";
import { resolveActiveProfileOrRedirect } from "@/lib/resolve-active-profile";
import { EmptyDocuments } from "@/components/empty-states/EmptyDocuments";
import { getLabels } from "@/lib/mode-labels";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

type DocumentRow = {
  id: string;
  created_at: string;
  profile_id: string;
  name: string;
  description: string | null;
  category: string | null;
  file_type: string | null;
  file_size: number | null;
};

const CATEGORY_TO_GROUP: Record<string, string> = {
  general: "General",
  insurance: "Insurance",
  prescription: "Prescriptions",
  legal: "Legal",
  "medical-record": "Medical Records",
  "glasses-rx": "Glasses Rx",
  other: "Other",
};

const GROUP_ORDER = [
  "General",
  "Insurance",
  "Prescriptions",
  "Legal",
  "Medical Records",
  "Glasses Rx",
  "Other",
];

function formatFileSize(bytes: number | null) {
  if (bytes == null || Number.isNaN(bytes)) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb >= 10 ? kb.toFixed(0) : kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  return `${mb >= 10 ? mb.toFixed(0) : mb.toFixed(1)} MB`;
}

function formatUploadedAt(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function groupForCategory(category: string | null) {
  const key = (category ?? "other").toLowerCase();
  return CATEGORY_TO_GROUP[key] ?? "Other";
}

function isPdf(fileType: string | null, name: string) {
  const t = (fileType ?? "").toLowerCase();
  if (t.includes("pdf")) return true;
  return name.toLowerCase().endsWith(".pdf");
}

function isImage(fileType: string | null) {
  const t = (fileType ?? "").toLowerCase();
  return t.startsWith("image/");
}

function FileIcon({ document }: { document: DocumentRow }) {
  const pdf = isPdf(document.file_type, document.name);
  const img = !pdf && isImage(document.file_type);
  if (pdf) {
    return (
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#c45c4a]/30 bg-[#fdf4f2] text-xs font-bold text-[#9b4336]"
        aria-hidden
      >
        PDF
      </span>
    );
  }
  if (img) {
    return (
      <span
        className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#7BAE8A]/40 bg-[#7BAE8A]/12 text-xs font-bold text-[#45785A]"
        aria-hidden
      >
        IMG
      </span>
    );
  }
  return (
    <span
      className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-[#7BAE8A]/30 bg-[#7BAE8A]/8 text-xs font-bold text-[#5c6d5f]"
      aria-hidden
    >
      FILE
    </span>
  );
}

export default async function DocumentsPage({ searchParams }: Props) {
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

  const active = resolveActiveProfileOrRedirect(profiles, readParam(q.profileId), "/documents");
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

  let documents: DocumentRow[] = [];
  let documentsError = false;

  const { data, error } = await supabase
    .from("documents")
    .select("id, created_at, profile_id, name, description, category, file_type, file_size")
    .eq("profile_id", profileId)
    .order("created_at", { ascending: false });

  if (error) {
    documentsError = true;
  } else {
    documents = (data ?? []) as DocumentRow[];
  }

  const grouped = new Map<string, DocumentRow[]>();
  for (const doc of documents) {
    const g = groupForCategory(doc.category);
    const list = grouped.get(g) ?? [];
    list.push(doc);
    grouped.set(g, list);
  }

  const orderedGroups = GROUP_ORDER.filter((g) => (grouped.get(g)?.length ?? 0) > 0);

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto w-full max-w-3xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          {labels.documents}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Store insurance cards, prescriptions, and other records securely. Downloads use a
          short-lived private link — file paths are never shown on this page.
        </p>

        {profiles.length > 1 ? (
          <div className="mt-6">
            <Suspense fallback={<div className="h-16 rounded-2xl border border-[#E8E0D8] bg-white/60" aria-hidden />}>
              <ProfileSelectorNav profiles={profiles} selectedProfileId={profileId} />
            </Suspense>
          </div>
        ) : null}

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
            <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
            <Link
              href={`/documents?profileId=${encodeURIComponent(profileId)}#upload`}
              className="inline-flex items-center justify-center rounded-lg bg-[#F2A97E] px-4 py-2 text-sm font-semibold text-white shadow-sm hover:opacity-95"
            >
              Upload document
            </Link>
          </div>

          <>
              <div id="upload" className="scroll-mt-8 rounded-xl border border-[#7BAE8A]/20 bg-white/90 p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-[#1a2e22]">Upload</h2>
                <p className="mt-1 text-sm text-[#5c6d5f]">Add a new file to this profile&apos;s vault.</p>
                <div className="mt-5">
                  <UploadForm profileId={profileId} />
                </div>
              </div>

              <div className="mt-10">
                <h2 className="text-lg font-semibold text-[#1a2e22]">Your documents</h2>
                {documentsError ? (
                  <p className="mt-4 rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">
                    We could not load documents. Please refresh and try again.
                  </p>
                ) : documents.length === 0 ? (
                  <EmptyDocuments
                    scrollToUpload={`/documents?profileId=${encodeURIComponent(profileId)}#upload`}
                    emptyMessage={
                      (profile as { is_self?: boolean | null }).is_self
                        ? "No documents yet for your profile"
                        : `No documents yet for ${firstName}`
                    }
                  />
                ) : (
                  <div className="mt-6 space-y-10">
                    {orderedGroups.map((groupName) => {
                      const items = grouped.get(groupName) ?? [];
                      return (
                        <section key={groupName}>
                          <h3 className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
                            {groupName}
                          </h3>
                          <ul className="mt-3 space-y-3">
                            {items.map((doc) => (
                              <li
                                key={doc.id}
                                className="rounded-xl border border-[#7BAE8A]/20 bg-white px-4 py-4 shadow-sm"
                              >
                                <div className="flex flex-wrap items-start gap-4">
                                  <FileIcon document={doc} />
                                  <div className="min-w-0 flex-1">
                                    <p className="font-semibold text-[#1a2e22]">{doc.name}</p>
                                    {doc.description?.trim() && (
                                      <p className="mt-1 text-sm text-[#5c6d5f]">{doc.description}</p>
                                    )}
                                    <div className="mt-2 flex flex-wrap gap-2 text-xs text-[#5c6d5f]">
                                      <span>{formatUploadedAt(doc.created_at)}</span>
                                      <span aria-hidden>·</span>
                                      <span>{formatFileSize(doc.file_size)}</span>
                                    </div>
                                    <span className="mt-2 inline-block rounded-full border border-[#F2A97E]/45 bg-[#F2A97E]/12 px-2.5 py-0.5 text-xs font-semibold text-[#8b4a24]">
                                      {groupForCategory(doc.category)}
                                    </span>
                                  </div>
                                  <DocumentRowActions documentId={doc.id} />
                                </div>
                              </li>
                            ))}
                          </ul>
                        </section>
                      );
                    })}
                  </div>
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
