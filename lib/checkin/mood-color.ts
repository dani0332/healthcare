export function moodColor(mood: string | null | undefined): string {
  const m = (mood ?? "").toLowerCase();
  if (m === "sad") return "#89B8D4";
  if (m === "anxious") return "#E8B86D";
  if (m === "neutral") return "#C9C3BC";
  if (m === "calm") return "#7BAE8A";
  if (m === "happy") return "#F2A97E";
  return "#E8E0D8";
}

export function feelingEmoji(score: number) {
  const map: Record<number, string> = { 1: "😢", 2: "😕", 3: "😐", 4: "🙂", 5: "😊" };
  return map[score] ?? "😐";
}
