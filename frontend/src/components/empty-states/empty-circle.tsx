export function EmptyCircle() {
  const roles = [
    { name: 'Viewer', description: 'Can see health info but not edit', color: '#8A9A8D', bg: '#F3EEE8', border: '#E8E0D8' },
    { name: 'Editor', description: 'Can log vitals, notes, and doses', color: '#2d5c3d', bg: '#EBF4EE', border: '#3B6B4E55' },
    { name: 'Admin', description: 'Full access including medications', color: '#2d4a38', bg: '#315C4218', border: '#315C4240' },
  ];

  return (
    <div className="mt-4">
      <div className="rounded-[12px] border border-[#E1EAE5] bg-[#F7FBF8] px-6 py-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-white shadow-sm" aria-hidden>
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#108135" strokeWidth="1.75">
            <circle cx="9" cy="8" r="3" />
            <path d="M4 19v-1a4 4 0 014-4h2a4 4 0 014 4v1" strokeLinecap="round" />
            <circle cx="17" cy="9" r="2.5" />
            <path d="M20 19v0a3 3 0 00-3-3h-1" strokeLinecap="round" />
          </svg>
        </div>
        <p className="font-display text-base font-medium text-[#1A2E22]">No caregivers added yet</p>
        <p className="mx-auto mt-1.5 max-w-xs text-sm leading-relaxed text-[#5C6D5F]">
          Invite family members or helpers below. They&apos;ll only see what their role allows.
        </p>
      </div>
      <div className="mt-4">
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#8A9A8D]">Access roles</p>
        <div className="space-y-2">
          {roles.map((role) => (
            <div
              key={role.name}
              className="flex items-center gap-3 rounded-[10px] border px-4 py-3"
              style={{ borderColor: role.border, backgroundColor: role.bg }}
            >
              <span
                className="shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold"
                style={{ color: role.color, borderColor: role.border, backgroundColor: 'white' }}
              >
                {role.name}
              </span>
              <span className="text-sm text-[#5C6D5F]">{role.description}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
