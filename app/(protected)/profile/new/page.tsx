import Link from "next/link";
import { CreateProfileForm } from "@/components/care-profile/create-profile-form";

export default function NewCareProfilePage() {
  return (
    <main className="min-h-screen bg-white">
      <div className="mx-auto w-full max-w-xl px-6 py-10">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">
          KinCare
        </p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight text-[#1a2e22]">
          New care profile
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Create a profile for someone you support. You can update details later from the
          dashboard.
        </p>

        <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
          <div
            className="mb-8 h-1 w-16 rounded-full bg-[#F2A97E]"
            aria-hidden
          />
          <CreateProfileForm />
        </div>

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href="/dashboard" className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to dashboard
          </Link>
        </p>
      </div>
    </main>
  );
}
