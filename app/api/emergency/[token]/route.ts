import { createClient, createClient as createAdminClient } from "@supabase/supabase-js";
import { QR_VISIBILITY_DEFAULTS } from "@/lib/qr-visibility-utils";

type ProfileRow = {
  id: string;
  full_name: string | null;
  blood_type: string | null;
  allergies: unknown;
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
    .select("id, full_name, blood_type, allergies, emergency_contact_name, emergency_contact_phone")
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

  const medicationItems =
    medications.length === 0
      ? "<li style='padding:8px 0;'>No active medications listed.</li>"
      : medications
          .map((med) => {
            const name = htmlEscape(med.name?.trim() || "Unnamed medication");
            const dosage = htmlEscape(med.dosage?.trim() || "Dosage not listed");
            const frequency = htmlEscape(med.frequency?.trim() || "Frequency not listed");
            const prescriber = visibility.show_prescribing_doctors && med.prescribing_doctor?.trim()
              ? `<div>Prescriber: ${htmlEscape(med.prescribing_doctor!.trim())}</div>`
              : "";
            const pharmacy = visibility.show_pharmacy && med.pharmacy?.trim()
              ? `<div>Pharmacy: ${htmlEscape(med.pharmacy!.trim())}</div>`
              : "";
            return `<li style="padding:10px 0;border-bottom:1px solid #7BAE8A22;">
              <div style="font-weight:700;">${name}</div>
              <div>Dosage: ${dosage}</div>
              <div>Frequency: ${frequency}</div>
              ${prescriber}${pharmacy}
            </li>`;
          })
          .join("");

  const allergyItems =
    allergies.length === 0
      ? "<li style='padding:8px 0;'>No allergies listed.</li>"
      : allergies.map((allergy) => `<li style="padding:8px 0;">${htmlEscape(allergy)}</li>`).join("");

  const showName = visibility.show_emergency_contact_name;
  const showPhone = visibility.show_emergency_contact_phone;
  const contactItems =
    emergencyContacts.length === 0 || (!showName && !showPhone)
      ? "<li style='padding:8px 0;'>No emergency contacts listed.</li>"
      : emergencyContacts
          .map((contact) => {
            const parts = contact.split(" — ");
            const name = parts[0]?.trim() ?? "";
            const phone = parts[1]?.trim() ?? "";
            const displayParts: string[] = [];
            if (showName && name) displayParts.push(htmlEscape(name));
            if (showPhone && phone) displayParts.push(htmlEscape(phone));
            const display = displayParts.join(" — ");
            return display ? `<li style="padding:8px 0;">${display}</li>` : "";
          })
          .filter(Boolean)
          .join("") || "<li style='padding:8px 0;'>No emergency contacts listed.</li>";

  const html = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>KinCare Emergency Information</title>
  </head>
  <body style="margin:0;background:#ffffff;color:#102117;font-family:Arial,Helvetica,sans-serif;">
    <main style="max-width:900px;margin:0 auto;padding:28px 22px 40px 22px;">
      <header style="border:2px solid #7BAE8A55;border-radius:18px;padding:22px;background:linear-gradient(160deg,#ffffff,#7BAE8A0F);">
        <p style="margin:0 0 6px 0;color:#4e7f5b;font-weight:700;letter-spacing:.12em;text-transform:uppercase;font-size:14px;">KinCare Emergency Card</p>
        <h1 style="margin:0;font-size:42px;line-height:1.15;">${htmlEscape(elderName)}</h1>
        ${visibility.show_blood_type ? `<p style="margin:14px 0 0 0;font-size:24px;line-height:1.35;"><strong>Blood Type:</strong> ${htmlEscape(bloodType)}</p>` : ""}
      </header>

      ${visibility.show_medications ? `<section style="margin-top:28px;">
        <h2 style="margin:0 0 10px 0;color:#3f7050;font-size:30px;">Active Medications</h2>
        <ul style="margin:0;padding-left:22px;font-size:22px;line-height:1.5;">${medicationItems}</ul>
      </section>` : ""}

      ${visibility.show_allergies ? `<section style="margin-top:28px;">
        <h2 style="margin:0 0 10px 0;color:#3f7050;font-size:30px;">Allergies</h2>
        <ul style="margin:0;padding-left:22px;font-size:22px;line-height:1.5;">${allergyItems}</ul>
      </section>` : ""}

      ${showName || showPhone ? `<section style="margin-top:28px;">
        <h2 style="margin:0 0 10px 0;color:#3f7050;font-size:30px;">Emergency Contacts</h2>
        <ul style="margin:0;padding-left:22px;font-size:22px;line-height:1.5;">${contactItems}</ul>
      </section>` : ""}

      <footer style="margin-top:30px;border-top:1px solid #7BAE8A44;padding-top:16px;">
        <p style="margin:0;color:#4c5f52;font-size:18px;">Last updated: ${htmlEscape(lastUpdated)}</p>
        <p style="margin:8px 0 0 0;color:#2c4a37;font-size:19px;font-weight:700;">
          This information is provided by KinCare. For emergencies call 911.
        </p>
      </footer>
    </main>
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
