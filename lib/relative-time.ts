/**
 * Human-readable relative time for feed timestamps.
 * Pass `now` from the caller so server components avoid impure defaults in tight loops.
 */
export function formatRelativeTime(iso: string, now: Date): string {
  const then = new Date(iso).getTime();
  const nowMs = now.getTime();
  if (Number.isNaN(then)) return "—";

  const diffSec = Math.floor((nowMs - then) / 1000);
  if (diffSec < 45) return "just now";
  if (diffSec < 3600) {
    const m = Math.floor(diffSec / 60);
    return `${m} minute${m === 1 ? "" : "s"} ago`;
  }
  if (diffSec < 86400) {
    const h = Math.floor(diffSec / 3600);
    return `${h} hour${h === 1 ? "" : "s"} ago`;
  }

  const thenDate = new Date(then);
  const yesterday = new Date(nowMs);
  yesterday.setDate(yesterday.getDate() - 1);

  const sameDay = (a: Date, b: Date) =>
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate();

  if (sameDay(yesterday, thenDate)) return "Yesterday";

  if (diffSec < 86400 * 7) {
    const d = Math.floor(diffSec / 86400);
    return `${d} day${d === 1 ? "" : "s"} ago`;
  }

  return thenDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
