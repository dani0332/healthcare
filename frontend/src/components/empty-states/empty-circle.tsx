/**
 * The four roles a care circle member can hold.
 *
 * Caregiver used to be missing from this list, which made it a misleading summary of what
 * inviting somebody can mean — it is the role most invitations actually want.
 *
 * One treatment for all four rather than three unrelated palettes, one of which was a cream
 * left over from the previous design. Access increases down the list, and the badge gets
 * progressively more emphasis to say so, which is the only thing colour is doing here.
 */
const ROLES = [
  { name: 'Viewer', description: 'Can see what is shared and send messages, but change nothing' },
  { name: 'Caregiver', description: 'Logs day-to-day care without changing the record around it' },
  { name: 'Editor', description: 'Can view and update day-to-day care, without managing access' },
  { name: 'Admin', description: 'Full access, including inviting and removing caregivers' },
];

export function EmptyCircle() {
  return (
    <div className="mt-4">
      <div className="rounded-[12px] border border-[#DDE7E1] bg-[#F7FBF8] px-6 py-8 text-center">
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
        <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.15em] text-[#789087]">Access roles</p>
        <div className="space-y-2">
          {ROLES.map((role) => (
            <div
              key={role.name}
              className="flex flex-wrap items-center gap-3 rounded-[10px] border border-[#DDE7E1] bg-white px-4 py-3"
            >
              <span className="shrink-0 rounded-full border border-[#B8D9C2] bg-[#EBF4EE] px-2.5 py-0.5 text-xs font-semibold text-[#2D6A4F]">
                {role.name}
              </span>
              <span className="min-w-0 text-sm text-[#43584B]">{role.description}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
