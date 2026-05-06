"use server";

import { createClient } from "@/lib/supabase/server";

export async function getGuideProgress(): Promise<string[]> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return [];

  const { data } = await supabase
    .from("user_guide_progress")
    .select("completed_items")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!data) return [];
  const items = data.completed_items;
  if (!Array.isArray(items)) return [];
  return items.filter((v): v is string => typeof v === "string");
}

export async function toggleGuideItem(
  itemId: string,
  completed: boolean,
): Promise<{ error?: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Not authenticated" };

  const { data: existing } = await supabase
    .from("user_guide_progress")
    .select("completed_items")
    .eq("user_id", user.id)
    .maybeSingle();

  const current: string[] = Array.isArray(existing?.completed_items)
    ? (existing.completed_items as unknown[]).filter(
        (v): v is string => typeof v === "string",
      )
    : [];

  const next = completed
    ? Array.from(new Set([...current, itemId]))
    : current.filter((id) => id !== itemId);

  const { error } = await supabase
    .from("user_guide_progress")
    .upsert(
      { user_id: user.id, completed_items: next, updated_at: new Date().toISOString() },
      { onConflict: "user_id" },
    );

  if (error) return { error: error.message };
  return {};
}
