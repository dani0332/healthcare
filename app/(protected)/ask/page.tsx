import Link from "next/link";
import { ChatInterface } from "@/components/ai/chat-interface";
import { createClient } from "@/lib/supabase/server";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AskPage({ searchParams }: Props) {
  const params = await searchParams;
  const profileId = readParam(params.profileId)?.trim() ?? "";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let elderNameForChat = "someone you support";
  let pageTitle = "Ask KinCare AI";
  let profileAllowed = false;

  if (profileId && user) {
    const { data: profile } = await supabase
      .from("care_profiles")
      .select("full_name, owner_id")
      .eq("id", profileId)
      .single();

    if (!profile || profile.owner_id !== user.id) {
      profileAllowed = false;
      pageTitle = "Profile not found";
    } else {
      profileAllowed = true;
      const name = (profile.full_name as string | undefined)?.trim();
      if (name) {
        elderNameForChat = name;
        pageTitle = `Ask about ${name}'s care`;
      } else {
        pageTitle = "Ask about this care profile";
      }
    }
  }

  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-2xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">{pageTitle}</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          KinCare AI uses your profile, medications, and appointments to give practical, plain-language
          guidance. It is not a substitute for a clinician.
        </p>

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div className="mb-6 h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
          {profileId && !profileAllowed ? (
            <div className="rounded-xl border border-[#7BAE8A]/30 bg-[#7BAE8A]/10 px-4 py-5 text-sm text-[#2d4a38]">
              <p className="font-medium">We could not open this care profile</p>
              <p className="mt-2 leading-relaxed text-[#5c6d5f]">
                This link may be invalid, or the profile may belong to another account. Open KinCare AI
                from your dashboard on a profile you manage.
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6a9e7a]"
              >
                Go to dashboard
              </Link>
            </div>
          ) : profileAllowed ? (
            <ChatInterface profileId={profileId} elderName={elderNameForChat} />
          ) : (
            <div className="rounded-xl border border-[#F2A97E]/35 bg-[#F2A97E]/10 px-4 py-5 text-sm text-[#5c3d28]">
              <p className="font-medium text-[#2d4a38]">Choose a care profile first</p>
              <p className="mt-2 leading-relaxed">
                Open the dashboard and tap <span className="font-semibold">Ask AI</span> on a
                profile, or add{" "}
                <code className="rounded bg-white/80 px-1.5 py-0.5 text-xs text-[#1a2e22]">
                  ?profileId=
                </code>{" "}
                to the URL with a valid profile id.
              </p>
              <Link
                href="/dashboard"
                className="mt-4 inline-flex items-center justify-center rounded-lg bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white hover:bg-[#6a9e7a]"
              >
                Go to dashboard
              </Link>
            </div>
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
