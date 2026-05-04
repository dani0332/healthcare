import { Suspense } from "react";
import { MfaSetup } from "@/components/auth/mfa-setup";

type Props = {
  searchParams: Promise<{ from?: string }>;
};

export default async function MfaPage({ searchParams }: Props) {
  const { from } = await searchParams;
  const returnTo = from === "settings" ? "/settings" : undefined;

  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold text-slate-900">
        Two-factor authentication
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        Add an extra layer of security to your account by requiring a
        verification code when you sign in.
      </p>
      <Suspense fallback={<div className="mt-6 h-24" aria-hidden />}>
        <MfaSetup returnTo={returnTo} />
      </Suspense>
    </main>
  );
}
