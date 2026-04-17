import { NextResponse } from "next/server";
import { checkDrugInteractions, type InteractionWarning } from "@/lib/fda-interactions";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 10;

const rateBuckets = new Map<string, number[]>();

function rateLimitOk(userId: string): boolean {
  const now = Date.now();
  const prev = rateBuckets.get(userId) ?? [];
  const fresh = prev.filter((t) => now - t < WINDOW_MS);
  if (fresh.length >= MAX_PER_WINDOW) {
    rateBuckets.set(userId, fresh);
    return false;
  }
  fresh.push(now);
  rateBuckets.set(userId, fresh);
  return true;
}

type Body = {
  medications?: Array<{ id?: string; name?: string }>;
};

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!rateLimitOk(user.id)) {
    return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const raw = body.medications;
  if (!Array.isArray(raw)) {
    return NextResponse.json({ error: "medications array required" }, { status: 400 });
  }

  const medications = raw
    .slice(0, 8)
    .map((m) => ({
      id: typeof m.id === "string" ? m.id.trim() : "",
      name: typeof m.name === "string" ? m.name.trim() : "",
    }))
    .filter((m) => m.id && m.name);

  if (medications.length < 2) {
    return NextResponse.json({ interactions: [] satisfies InteractionWarning[] });
  }

  const interactions = await checkDrugInteractions(medications);
  return NextResponse.json({ interactions });
}
