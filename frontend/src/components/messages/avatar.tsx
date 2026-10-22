'use client';

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? `${parts[0][0]}${parts[1][0]}`.toUpperCase() : (parts[0] ?? '?').slice(0, 2).toUpperCase();
}

/** Its own file so the transcript and the page can both use it without importing each other. */
export function Avatar({ name, size = 'md' }: { name: string; size?: 'sm' | 'md' | 'lg' }) {
  const sizeClass = size === 'lg' ? 'h-14 w-14 text-lg' : size === 'sm' ? 'h-9 w-9 text-xs' : 'h-11 w-11 text-sm';
  return (
    <div
      className={`flex shrink-0 items-center justify-center rounded-full bg-[#DCEDE2] font-semibold text-[#315C42] ${sizeClass}`}
      aria-hidden
    >
      {initials(name)}
    </div>
  );
}
