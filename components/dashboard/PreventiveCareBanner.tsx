import Link from "next/link";

type Props = {
  overdueCount: number;
  dueSoonCount: number;
  profileId: string;
};

export function PreventiveCareBanner({ overdueCount, dueSoonCount, profileId }: Props) {
  const total = overdueCount + dueSoonCount;
  if (total === 0) return null;

  const href = `/appointments?profileId=${encodeURIComponent(profileId)}&tab=preventive`;

  return (
    <div
      className={`mb-[14px] flex items-center justify-between gap-4 rounded-2xl border px-5 py-4 ${
        overdueCount > 0
          ? "border-[#c45c4a]/30 bg-[#fdf4f2]"
          : "border-[#F2A97E]/40 bg-[#FDF3EC]"
      }`}
    >
      <div className="flex items-center gap-3">
        <span
          className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px] ${
            overdueCount > 0 ? "bg-[#FCEBEB]" : "bg-[#FDF3EC]"
          }`}
        >
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke={overdueCount > 0 ? "#A32D2D" : "#C47A3A"}
            strokeWidth="1.9"
            aria-hidden
          >
            <path d="M12 8v4l3 3" strokeLinecap="round" />
            <circle cx="12" cy="12" r="9" />
          </svg>
        </span>
        <div>
          <p className={`text-sm font-semibold ${overdueCount > 0 ? "text-[#7a3d32]" : "text-[#8b4a24]"}`}>
            {overdueCount > 0
              ? `${overdueCount} preventive care item${overdueCount === 1 ? "" : "s"} overdue`
              : `${dueSoonCount} preventive care item${dueSoonCount === 1 ? "" : "s"} due soon`}
          </p>
          <p className={`text-xs ${overdueCount > 0 ? "text-[#9b4336]" : "text-[#B06A2A]"}`}>
            {overdueCount > 0 && dueSoonCount > 0
              ? `+${dueSoonCount} more due soon`
              : "Review your preventive care schedule"}
          </p>
        </div>
      </div>
      <Link
        href={href}
        className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
          overdueCount > 0
            ? "border-[#c45c4a]/30 bg-white text-[#9b4336] hover:bg-[#fdf4f2]"
            : "border-[#F2A97E]/50 bg-white text-[#8b4a24] hover:bg-[#FDF3EC]"
        }`}
      >
        Review →
      </Link>
    </div>
  );
}
