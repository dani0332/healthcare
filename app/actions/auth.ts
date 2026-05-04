"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { logAuditEvent } from "@/lib/audit-log";

function normalizeEmail(value: FormDataEntryValue | null) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function normalizePassword(value: FormDataEntryValue | null) {
  return String(value ?? "");
}

function safeInternalPath(s: string): string | null {
  const t = s.trim();
  if (!t.startsWith("/") || t.startsWith("//")) {
    return null;
  }
  if (t.includes("://")) {
    return null;
  }
  return t;
}

export async function signUp(formData: FormData) {
  const fullName = String(formData.get("full_name") ?? "").trim();
  const email = normalizeEmail(formData.get("email"));
  const password = normalizePassword(formData.get("password"));

  if (!email || !password || password.length < 12) {
    redirect("/signup?error=Use+a+valid+email+and+a+12%2B+character+password");
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: fullName,
        onboarding_completed: false,
      },
    },
  });

  if (error) {
    redirect(`/signup?error=${encodeURIComponent(error.message)}`);
  }

  redirect("/onboarding/concern");
}

export async function signIn(formData: FormData) {
  const email = normalizeEmail(formData.get("email"));
  const password = normalizePassword(formData.get("password"));
  const nextFromForm = safeInternalPath(String(formData.get("next") ?? ""));

  if (!email || !password) {
    const q = nextFromForm
      ? `?error=${encodeURIComponent("Email and password are required")}&next=${encodeURIComponent(nextFromForm)}`
      : "?error=Email+and+password+are+required";
    redirect(`/login${q}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    const q = nextFromForm
      ? `?error=${encodeURIComponent("Invalid credentials")}&next=${encodeURIComponent(nextFromForm)}`
      : "?error=Invalid+credentials";
    redirect(`/login${q}`);
  }

  await logAuditEvent({
    action: "login",
    resourceType: "auth",
    metadata: { email },
  });

  if (nextFromForm) {
    redirect(nextFromForm);
  }
  redirect("/dashboard");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  await logAuditEvent({
    action: "logout",
    resourceType: "auth",
  });
  redirect("/login");
}

export async function completeOnboarding(formData?: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const nextMetadata = {
    ...(user.user_metadata ?? {}),
    onboarding_completed: true,
  };

  const { error } = await supabase.auth.updateUser({
    data: nextMetadata,
  });

  if (error) {
    redirect("/onboarding/complete");
  }

  const requested = formData
    ? String(formData.get("destination") ?? "").trim()
    : "";
  const safeDest = safeInternalPath(requested);
  redirect(safeDest ?? "/dashboard");
}
