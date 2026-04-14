import { MfaSetup } from "@/components/auth/mfa-setup";

export default function MfaPage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-center px-6">
      <h1 className="text-3xl font-semibold text-slate-900">Set up MFA</h1>
      <p className="mt-2 text-sm text-slate-600">
        This is required for HIPAA-sensitive workflows in KinCare.
      </p>
      <MfaSetup />
    </main>
  );
}
