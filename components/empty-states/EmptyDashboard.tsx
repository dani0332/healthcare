import Link from "next/link";

export function EmptyDashboard() {
  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-2xl border border-[#E8E0D8] bg-white px-8 py-14 text-center shadow-sm">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#1A2E22]" aria-hidden>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#7BAE8A" strokeWidth="1.75">
            <circle cx="9" cy="8" r="3" />
            <path d="M4 19v-1a4 4 0 014-4h2a4 4 0 014 4v1" strokeLinecap="round" />
            <circle cx="17" cy="9" r="2.5" />
            <path d="M20 19v0a3 3 0 00-3-3h-1" strokeLinecap="round" />
          </svg>
        </div>
        <h3 className="font-display text-2xl font-medium tracking-[-0.02em] text-[#1A2E22]">
          Welcome to KinCare
        </h3>
        <p className="mx-auto mt-3 max-w-sm text-[17px] leading-[1.75] text-[#5C6D5F]">
          Create a care profile to start tracking medications, appointments, and vitals for someone you look after.
        </p>
        <Link
          href="/profile/new"
          className="mt-8 inline-flex items-center justify-center gap-2 rounded-2xl bg-[#7BAE8A] px-6 py-3 text-sm font-semibold text-white shadow-sm transition-all duration-200 hover:-translate-y-px hover:bg-[#6a9e7a]"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" aria-hidden>
            <path d="M12 5v14M5 12h14" strokeLinecap="round" />
          </svg>
          Create your first profile
        </Link>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { icon: "💊", label: "Medications" },
          { icon: "📅", label: "Appointments" },
          { icon: "❤️", label: "Vitals" },
          { icon: "👥", label: "Care circle" },
        ].map(({ icon, label }) => (
          <div key={label} className="flex flex-col items-center gap-2 rounded-2xl border border-[#E8E0D8] bg-white px-3 py-4 text-center shadow-sm">
            <span className="text-2xl" aria-hidden>{icon}</span>
            <span className="text-xs font-semibold text-[#5C6D5F]">{label}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
