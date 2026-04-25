import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { AcceptInviteClient } from "./accept-invite-client";

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function readParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function AcceptInvitePage({ searchParams }: Props) {
  const sp = await searchParams;
  const token = (readParam(sp.token) ?? "").trim();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const returnPath = token
    ? `/accept-invite?token=${encodeURIComponent(token)}`
    : "";
  const loginHref = token
    ? `/login?next=${encodeURIComponent(returnPath)}`
    : "/login";

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
      <div className="mx-auto w-full max-w-md rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm sm:p-8">
        <Link
          href="/"
          className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl tracking-[-0.02em]"
        >
          <span className="font-semibold text-[#7BAE8A]">Kin</span>
          <span className="font-normal text-[#1A2E22]">Care</span>
        </Link>

        <h1 className="mt-6 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1A2E22]">
          Care circle invitation
        </h1>
        <p className="mt-2 text-sm text-[#5C6D5F]">
          This invitation expires in 48 hours. After you sign in with the same email the invite
          was sent to, you can join the care circle.
        </p>

        {!token ? (
          <p className="mt-5 text-sm text-[#7a3d32]">This invite link is missing a token. Please use the full link from your email.</p>
        ) : !user ? (
          <div className="mt-6">
            <p className="text-sm text-[#1A2E22]">Sign in to continue.</p>
            <Link
              href={loginHref}
              className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] sm:w-auto"
            >
              Sign in
            </Link>
          </div>
        ) : (
          <AcceptInviteClient token={token} />
        )}
      </div>
    </main>
  );
}
