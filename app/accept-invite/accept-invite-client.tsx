"use client";

import { acceptCircleInvite } from "@/app/actions/circle";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

type Props = {
  token: string;
};

export function AcceptInviteClient({ token }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  return (
    <div className="mt-6 space-y-4">
      {error ? (
        <div
          className="rounded-2xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]"
          role="alert"
        >
          {error}
        </div>
      ) : null}
      <button
        type="button"
        disabled={isPending}
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const res = await acceptCircleInvite(token);
            if ("error" in res) {
              setError(res.error);
              return;
            }
            router.push("/dashboard");
            router.refresh();
          });
        }}
        className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#4A7A5C] disabled:opacity-60 sm:w-auto"
      >
        {isPending ? "Joining care circle…" : "Accept invitation"}
      </button>
    </div>
  );
}
