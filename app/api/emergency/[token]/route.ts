import { createClient, createClient as createAdminClient } from "@supabase/supabase-js";
import { QR_VISIBILITY_DEFAULTS } from "@/lib/qr-visibility-utils";

type ProfileRow = {
  id: string;
  full_name: string | null;
  blood_type: string | null;
  allergies: unknown;
  date_of_birth: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
};

type MedicationRow = {
  id: string;
  name: string | null;
  dosage: string | null;
  frequency: string | null;
  prescribing_doctor?: string | null;
  pharmacy?: string | null;
  is_active: boolean | null;
};

function htmlEscape(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .map((entry) => String(entry).trim())
      .filter((entry) => entry.length > 0);
  }
  if (typeof value === "string") {
    return value
      .split(",")
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }
  return [];
}

function emergencyContactsFromProfile(profile: ProfileRow): string[] {
  const fromPair = [profile.emergency_contact_name, profile.emergency_contact_phone]
    .filter((value): value is string => typeof value === "string" && value.trim().length > 0)
    .map((value) => value.trim());
  if (fromPair.length > 0) return [fromPair.join(" — ")];

  return [];
}

function notFoundHtml(message = "Profile not found.") {
  return `<html><body style='font-family:Arial,sans-serif;padding:24px;'>${message}</body></html>`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ token: string }> },
) {
  const { token } = await context.params;

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    console.error("Missing environment variables:", {
      hasUrl: !!supabaseUrl,
      hasAnonKey: !!supabaseAnonKey,
      hasServiceKey: !!serviceRoleKey,
    });
    return new Response("Configuration error.", { status: 500 });
  }

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const { data: qrRow } = await supabase
    .from("qr_visibility")
    .select("profile_id, emergency_token")
    .eq("emergency_token", token)
    .maybeSingle();

  if (!qrRow) {
    return new Response(notFoundHtml("Emergency card not found."), {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const profileId = qrRow.profile_id as string;
  const adminSupabase = createAdminClient(supabaseUrl, serviceRoleKey);
  const { data: visibilityRow } = await adminSupabase
    .from("qr_visibility")
    .select(
      "show_blood_type, show_allergies, show_medications, show_emergency_contact_name, show_emergency_contact_phone, show_age, show_date_of_birth, show_medical_conditions, show_prescribing_doctors, show_pharmacy, show_primary_care_doctor, show_insurance, show_pinned_notes",
    )
    .eq("profile_id", profileId)
    .maybeSingle();
  const visibility = visibilityRow ?? QR_VISIBILITY_DEFAULTS;

  const hasAnyVisibleSection =
    visibility.show_blood_type ||
    visibility.show_allergies ||
    visibility.show_emergency_contact_name ||
    visibility.show_emergency_contact_phone ||
    visibility.show_medications;

  if (!hasAnyVisibleSection) {
    return new Response(notFoundHtml("No information available."), {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const { data: profileData, error: profileError } = await adminSupabase
    .from("care_profiles")
    .select("id, full_name, blood_type, allergies, emergency_contact_name, emergency_contact_phone, date_of_birth")
    .eq("id", profileId)
    .maybeSingle();

  if (profileError || !profileData) {
    console.error("Profile fetch failed:", { profileId, error: profileError, data: profileData });
    return new Response(notFoundHtml("Profile not found."), {
      status: 404,
      headers: { "Content-Type": "text/html; charset=utf-8" },
    });
  }

  const profile = profileData as ProfileRow;
  const { data: medicationRows } = await adminSupabase
    .from("medications")
    .select("id, name, dosage, frequency, prescribing_doctor, pharmacy, is_active")
    .eq("profile_id", profileId)
    .eq("is_active", true)
    .order("name", { ascending: true });

  const medications = (medicationRows ?? []) as MedicationRow[];
  const allergies = toStringList(profile.allergies);
  const emergencyContacts = emergencyContactsFromProfile(profile);
  const elderName = profile.full_name?.trim() || "Care profile";
  const bloodType = profile.blood_type?.trim() || "Not listed";
  const lastUpdated = new Date(
    profile.updated_at || profile.created_at || new Date().toISOString(),
  ).toLocaleString();

  function calculateAge(dob: string | null): number | null {
    if (!dob) return null;
    const birth = new Date(dob);
    if (Number.isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) age--;
    return age;
  }

  const age = calculateAge(profile.date_of_birth ?? null);

  function formatDob(dob: string | null): string | null {
    if (!dob) return null;
    const d = new Date(dob);
    if (Number.isNaN(d.getTime())) return null;
    return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
  }

  const dobFormatted = formatDob(profile.date_of_birth ?? null);

  const showName = visibility.show_emergency_contact_name;
  const showPhone = visibility.show_emergency_contact_phone;

  const missingContacts = emergencyContacts.length === 0 || (!showName && !showPhone);

  function toTitleCase(str: string): string {
    return str
      .toLowerCase()
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  const medicationCards =
    medications.length === 0
      ? `<div style="padding:14px;background:#F9F6F2;border-radius:10px;color:#5C6D5F;font-size:15px;">No active medications listed.</div>`
      : medications
          .map((med) => {
            const name = htmlEscape(toTitleCase(med.name?.trim() || "Unnamed medication"));
            const dosage = htmlEscape(med.dosage?.trim() || "Not listed");
            const frequency = htmlEscape(med.frequency?.trim() || "Not listed");
            const prescriber = "";
            const pharmacy = "";
            return `<div style="background:#ffffff;border:1px solid #E8E0D8;border-radius:10px;padding:14px;margin-bottom:10px;">
              <div style="font-weight:700;font-size:16px;color:#1A2E22;">${name}</div>
              <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:8px;">
                <span style="background:#EBF4EE;color:#2d5c3d;padding:3px 10px;border-radius:20px;font-size:13px;font-weight:600;">${dosage}</span>
                <span style="background:#F3EEE8;color:#5C6D5F;padding:3px 10px;border-radius:20px;font-size:13px;">${frequency}</span>
              </div>
              ${prescriber}${pharmacy}
            </div>`;
          })
          .join("");

  const allergyChips =
    allergies.length === 0
      ? `<div style="padding:14px;background:#F9F6F2;border-radius:10px;color:#5C6D5F;font-size:15px;">No allergies listed.</div>`
      : allergies
          .map(
            (allergy) =>
              `<span style="display:inline-block;background:#FCEBEB;color:#A32D2D;border:1px solid #f0c0c0;padding:6px 14px;border-radius:20px;font-size:15px;font-weight:600;margin:0 6px 6px 0;">${htmlEscape(allergy)}</span>`,
          )
          .join("");

  const contactList =
    missingContacts
      ? `<div style="background:#FDF3EC;border:1px solid #F2A97E;border-radius:10px;padding:14px;">
          <p style="margin:0;font-size:15px;font-weight:700;color:#8b4a24;">⚠ No emergency contacts on file</p>
          <p style="margin:6px 0 0 0;font-size:13px;color:#8b4a24;">If you know this person, please contact their family or care team.</p>
        </div>`
      : emergencyContacts
          .map((contact) => {
            const parts = contact.split(" — ");
            const name = parts[0]?.trim() ?? "";
            const phone = parts[1]?.trim() ?? "";
            const displayParts: string[] = [];
            if (showName && name) displayParts.push(htmlEscape(name));
            if (showPhone && phone) displayParts.push(htmlEscape(phone));
            const display = displayParts.join(" — ");
            return display
              ? `<div style="background:#ffffff;border:1px solid #E8E0D8;border-radius:10px;padding:14px;margin-bottom:10px;">
                  <div style="font-weight:700;font-size:16px;color:#1A2E22;">${htmlEscape(name)}</div>
                  ${showPhone && phone ? `<div style="margin-top:4px;font-size:20px;font-weight:700;color:#1A5FA0;"><a href="tel:${htmlEscape(phone)}" style="color:#1A5FA0;text-decoration:none;">${htmlEscape(phone)}</a></div>` : ""}
                </div>`
              : "";
          })
          .filter(Boolean)
          .join("");

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>KinCare Emergency Card — ${htmlEscape(elderName)}</title>
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; background: #F3EEE8; color: #1A2E22; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; }
      .card { max-width: 560px; margin: 0 auto; padding: 20px 16px 40px; }
      .section { background: #ffffff; border: 1px solid #E8E0D8; border-radius: 16px; padding: 18px; margin-bottom: 14px; }
      .section-label { font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #7BAE8A; margin: 0 0 10px 0; }
      .section-title { font-size: 18px; font-weight: 700; color: #1A2E22; margin: 0 0 14px 0; }
      h1 { margin: 6px 0 0 0; font-size: 32px; line-height: 1.15; color: #1A2E22; }
      .blood-type { display: inline-block; background: #FCEBEB; color: #A32D2D; border: 1.5px solid #f0c0c0; padding: 6px 18px; border-radius: 20px; font-size: 20px; font-weight: 700; margin-top: 12px; }
      .emergency-banner { background: #A32D2D; color: #ffffff; border-radius: 10px; padding: 12px 16px; margin-bottom: 14px; display: flex; align-items: center; gap: 10px; }
      .emergency-banner a { color: #ffffff; font-weight: 700; font-size: 20px; text-decoration: none; }
      .footer { margin-top: 20px; padding-top: 14px; border-top: 1px solid #E8E0D8; }
    </style>
  </head>
  <body>
    <div class="card">

      <div class="emergency-banner">
        <span style="font-size:22px;" aria-hidden>🚨</span>
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;opacity:.85;">Emergency</div>
          <a href="tel:911">Call 911</a>
        </div>
      </div>

      <div class="section">
        <p class="section-label">KinCare Emergency Card</p>
        <h1>${htmlEscape(elderName)}</h1>
        ${visibility.show_blood_type && bloodType !== "Not listed"
          ? `<div class="blood-type">Blood Type: ${htmlEscape(bloodType)}</div>`
          : ""}
        ${visibility.show_age && age !== null
          ? `<div style="margin-top:10px;font-size:15px;color:#1A2E22;"><strong>Age:</strong> ${age}</div>`
          : ""}
        ${visibility.show_date_of_birth && dobFormatted
          ? `<div style="margin-top:6px;font-size:15px;color:#1A2E22;"><strong>Date of birth:</strong> ${htmlEscape(dobFormatted)}</div>`
          : ""}
      </div>

      ${showName || showPhone ? `<div class="section">
        <p class="section-label">Emergency Contacts</p>
        ${contactList}
      </div>` : ""}

      ${visibility.show_allergies ? `<div class="section">
        <p class="section-label">Allergies &amp; Reactions</p>
        <div>${allergyChips}</div>
      </div>` : ""}

      ${visibility.show_medications ? `<div class="section">
        <p class="section-label">Active Medications</p>
        ${medicationCards}
      </div>` : ""}

      <div class="footer">
        <p style="margin:0;color:#5C6D5F;font-size:13px;">Last updated: ${htmlEscape(lastUpdated)}</p>
        <p style="margin:6px 0 0 0;color:#1A2E22;font-size:13px;font-weight:600;">Information provided by KinCare. For emergencies call 911.</p>
      </div>

    </div>
  </body>
</html>`;

  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store, private",
      "X-Robots-Tag": "noindex, nofollow",
    },
  });
}
