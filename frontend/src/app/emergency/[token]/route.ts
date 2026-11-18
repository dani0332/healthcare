import { formatQrDate, calculateAge, hasAnyQrPreviewSection } from '@/lib/qr-card';
import { SSR_FETCH_HEADERS } from '@/lib/ssr-fetch';
import type { QrEmergencyCardRecord } from '@/types/qr';

function trimTrailingSlash(value: string) {
  return value.replace(/\/+$/, '');
}

function normalizeAbsoluteUrl(value: string | undefined) {
  const trimmed = value?.trim();
  if (!trimmed) {
    return '';
  }

  if (trimmed.startsWith('/')) {
    return '';
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    return trimTrailingSlash(new URL(candidate).toString());
  } catch {
    return '';
  }
}

function resolveRequestOrigin(request: Request) {
  try {
    return new URL(request.url).origin;
  } catch {
    return '';
  }
}

function resolveEmergencyApiBaseUrl(request: Request) {
  const configuredApiUrl = normalizeAbsoluteUrl(process.env.BACKEND_API_URL || process.env.NEXT_PUBLIC_API_URL);
  if (configuredApiUrl) {
    return configuredApiUrl;
  }

  const requestOrigin = resolveRequestOrigin(request);
  if (requestOrigin) {
    return `${requestOrigin}/api/v1`;
  }

  throw new Error('Emergency QR API URL could not be resolved.');
}

function buildEmergencyApiUrl(request: Request, token: string) {
  const apiBaseUrl = resolveEmergencyApiBaseUrl(request);
  const url = new URL(apiBaseUrl);
  url.pathname = `${url.pathname.replace(/\/$/, '')}/qr/emergency/${encodeURIComponent(token)}`;
  return url.toString();
}

async function readResponseBodySnippet(response: Response) {
  try {
    return (await response.clone().text()).slice(0, 800);
  } catch {
    return '';
  }
}

function htmlEscape(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function notFoundHtml(message = 'LunaTag\u2122 not found.') {
  return `<html><body style="font-family:Arial,sans-serif;padding:24px;">${htmlEscape(message)}</body></html>`;
}

function buildEmergencyHtml(record: QrEmergencyCardRecord) {
  const { elder_name, emergency_preferences, last_updated, medications, profile, visibility } = record;
  const medical_directives = record.medical_directives ?? [];
  const allergies = profile.allergies.filter(Boolean);
  const conditions = profile.medical_conditions.filter(Boolean);
  const age = profile.age ?? calculateAge(profile.date_of_birth);
  const dateOfBirth = formatQrDate(profile.date_of_birth);
  const updatedAt = formatQrDate(last_updated, { month: 'long', day: 'numeric', year: 'numeric' }) ?? 'Unknown';

  const medicationCards =
    medications.length === 0
      ? `<div style="padding:14px;background:#F9F6F2;border-radius:10px;color:#5C6D5F;font-size:15px;">No active medications listed.</div>`
      : medications
          .map((medication) => {
            const lines = [
              visibility.show_prescribing_doctors && medication.prescribing_doctor
                ? `<p style="margin:6px 0 0 0;color:#8A9A8D;font-size:14px;">Prescriber: ${htmlEscape(medication.prescribing_doctor)}</p>`
                : '',
              visibility.show_pharmacy && medication.pharmacy
                ? `<p style="margin:4px 0 0 0;color:#8A9A8D;font-size:14px;">Pharmacy: ${htmlEscape(medication.pharmacy)}</p>`
                : '',
            ]
              .filter(Boolean)
              .join('');

            return `<div style="background:#ffffff;border:1px solid #DDE7E1;border-radius:10px;padding:14px;margin-bottom:10px;">
              <div style="font-weight:700;font-size:16px;color:#1A2E22;">${htmlEscape(medication.name)}</div>
              <div style="margin-top:6px;display:flex;flex-wrap:wrap;gap:8px;">
                <span style="background:#EBF4EE;color:#2d5c3d;padding:3px 10px;border-radius:20px;font-size:13px;font-weight:600;">${htmlEscape(medication.dosage ?? 'Dosage not listed')}</span>
                <span style="background:#F5F8F6;color:#5C6D5F;padding:3px 10px;border-radius:20px;font-size:13px;">${htmlEscape(medication.frequency ?? 'Frequency not listed')}</span>
              </div>
              ${lines}
            </div>`;
          })
          .join('');

  /**
   * Whether a directive is on file, and nothing else.
   *
   * This used to list all four directive types with a badge each, which told a responder
   * that three documents the family never had were "Not Available". One line answers the
   * only question the tag is allowed to answer here. The documents themselves stay behind
   * the Document Vault's signed links and are never reachable from the tag.
   */
  const hasMedicalDirective = medical_directives.some((directive) => directive.available);
  const medicalDirectiveCards = `<div style="background:#ffffff;border:1px solid #DDE7E1;border-radius:10px;padding:14px;display:flex;justify-content:space-between;gap:12px;align-items:center;">
        <div style="font-weight:700;font-size:15px;color:#1A2E22;">Medical Directive</div>
        <span style="white-space:nowrap;border-radius:999px;padding:5px 10px;font-size:12px;font-weight:700;background:${hasMedicalDirective ? '#EBF4EE' : '#F9F6F2'};color:${hasMedicalDirective ? '#3B6B4E' : '#8A9A8D'};">${hasMedicalDirective ? 'Available' : 'Not available'}</span>
      </div>`;

  const allergyChips =
    allergies.length === 0
      ? `<div style="padding:14px;background:#F9F6F2;border-radius:10px;color:#5C6D5F;font-size:15px;">No allergies listed.</div>`
      : allergies
          .map(
            (allergy) =>
              `<span style="display:inline-block;background:#FCEBEB;color:#A32D2D;border:1px solid #f0c0c0;padding:6px 14px;border-radius:20px;font-size:15px;font-weight:600;margin:0 6px 6px 0;">${htmlEscape(allergy)}</span>`,
          )
          .join('');

  const conditionChips =
    conditions.length === 0
      ? `<div style="padding:14px;background:#F9F6F2;border-radius:10px;color:#5C6D5F;font-size:15px;">No medical conditions listed.</div>`
      : conditions
          .map(
            (condition) =>
              `<span style="display:inline-block;background:#EBF4EE;color:#2d5c3d;border:1px solid #cfe4d6;padding:6px 14px;border-radius:20px;font-size:15px;font-weight:600;margin:0 6px 6px 0;">${htmlEscape(condition)}</span>`,
          )
          .join('');

  const primaryEmergencyContact =
    (visibility.show_emergency_contact_name && profile.emergency_contact_name) || (visibility.show_emergency_contact_phone && profile.emergency_contact_phone)
      ? {
          name: visibility.show_emergency_contact_name ? profile.emergency_contact_name : null,
          phone: visibility.show_emergency_contact_phone ? profile.emergency_contact_phone : null,
          relationship: profile.emergency_contact_relationship,
        }
      : null;

  const emergencyContacts = [
    primaryEmergencyContact,
    ...(visibility.show_additional_emergency_contacts
      ? emergency_preferences.emergency_contacts
          .filter((contact) => contact.name || contact.phone)
          .map((contact) => ({
            name: contact.name || null,
            phone: contact.phone || null,
            relationship: contact.relationship || null,
          }))
      : []),
  ].filter(Boolean) as { name: string | null; phone: string | null; relationship: string | null }[];
  const hasEmergencyContact = emergencyContacts.length > 0;
  const hasPreferredHospital =
    visibility.show_preferred_hospital && (emergency_preferences.preferred_hospital_name || emergency_preferences.preferred_hospital_location);
  const hasPreferredLanguage = visibility.show_preferred_language && emergency_preferences.language;
  const pageLanguage = emergency_preferences.language?.trim() || 'en';

  const emergencyContactCards = emergencyContacts
    .map(
      (contact) => `<div style="background:#ffffff;border:1px solid #DDE7E1;border-radius:10px;padding:14px;margin-bottom:10px;">
        ${contact.name ? `<div style="font-weight:700;font-size:16px;color:#1A2E22;">${htmlEscape(contact.name)}${contact.relationship ? ` (${htmlEscape(contact.relationship)})` : ''}</div>` : ''}
        ${contact.phone ? `<div style="margin-top:4px;font-size:20px;font-weight:700;color:#1A5FA0;">${htmlEscape(contact.phone)}</div>` : ''}
      </div>`,
    )
    .join('');

  const preferredHospitalCard = hasPreferredHospital
    ? `<div style="background:#ffffff;border:1px solid #DDE7E1;border-radius:10px;padding:14px;">
        ${emergency_preferences.preferred_hospital_name ? `<div style="font-weight:700;font-size:16px;color:#1A2E22;">${htmlEscape(emergency_preferences.preferred_hospital_name)}</div>` : ''}
        ${emergency_preferences.preferred_hospital_location ? `<div style="margin-top:4px;color:#5C6D5F;font-size:15px;">${htmlEscape(emergency_preferences.preferred_hospital_location)}</div>` : ''}
      </div>`
    : '';
  const preferredLanguageCard = hasPreferredLanguage
    ? `<div style="background:#ffffff;border:1px solid #DDE7E1;border-radius:10px;padding:14px;">
        <div style="font-weight:700;font-size:16px;color:#1A2E22;">${htmlEscape(emergency_preferences.language ?? '')}</div>
      </div>`
    : '';

  return `<!doctype html>
<html lang="${htmlEscape(pageLanguage)}">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>Welluna LunaTag\u2122 - ${htmlEscape(elder_name)}</title>
    <style>
      * { box-sizing: border-box; }
      body { margin: 0; background: #F5F8F6; color: #1A2E22; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Arial, sans-serif; }
      .card { max-width: 560px; margin: 0 auto; padding: 20px 16px 40px; }
      .section { background: #ffffff; border: 1px solid #DDE7E1; border-radius: 16px; padding: 18px; margin-bottom: 14px; }
      .section-label { font-size: 11px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: #3B6B4E; margin: 0 0 10px 0; }
      h1 { margin: 6px 0 0 0; font-size: 32px; line-height: 1.15; color: #1A2E22; }
      .blood-type { display: inline-block; background: #FCEBEB; color: #A32D2D; border: 1.5px solid #f0c0c0; padding: 6px 18px; border-radius: 20px; font-size: 20px; font-weight: 700; margin-top: 12px; }
      .emergency-banner { background: #A32D2D; color: #ffffff; border-radius: 10px; padding: 12px 16px; margin-bottom: 14px; display: flex; align-items: center; gap: 10px; }
      .emergency-banner a { color: #ffffff; font-weight: 700; font-size: 20px; text-decoration: none; }
      .footer { margin-top: 20px; padding-top: 14px; border-top: 1px solid #DDE7E1; }
    </style>
  </head>
  <body>
    <div class="card">
      <div class="emergency-banner">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="1.9" aria-hidden><path d="M12 3.5 2.5 20h19L12 3.5Z" stroke-linejoin="round"/><path d="M12 10v4.2M12 17.2v.1" stroke-linecap="round"/></svg>
        <div>
          <div style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;opacity:.85;">Emergency</div>
          <div style="color:#ffffff;font-weight:700;font-size:20px;">Call 911</div>
        </div>
      </div>

      <div class="section">
        <p class="section-label">Welluna LunaTag\u2122</p>
        <h1>${htmlEscape(elder_name)}</h1>
        ${visibility.show_blood_type && profile.blood_type ? `<div class="blood-type">Blood Type: ${htmlEscape(profile.blood_type)}</div>` : ''}
        ${visibility.show_age && age !== null ? `<div style="margin-top:10px;font-size:15px;color:#1A2E22;"><strong>Age:</strong> ${age}</div>` : ''}
        ${visibility.show_date_of_birth && dateOfBirth ? `<div style="margin-top:6px;font-size:15px;color:#1A2E22;"><strong>Date of birth:</strong> ${htmlEscape(dateOfBirth)}</div>` : ''}
        ${visibility.show_preferred_language && emergency_preferences.language ? `<div style="margin-top:6px;font-size:15px;color:#1A2E22;"><strong>Preferred language:</strong> ${htmlEscape(emergency_preferences.language)}</div>` : ''}
      </div>

      ${hasEmergencyContact ? `<div class="section"><p class="section-label">Emergency Contacts</p>${emergencyContactCards}</div>` : ''}
      ${hasPreferredHospital ? `<div class="section"><p class="section-label">Preferred Hospital</p>${preferredHospitalCard}</div>` : ''}
      ${hasPreferredLanguage ? `<div class="section"><p class="section-label">Preferred Language</p>${preferredLanguageCard}</div>` : ''}
      ${visibility.show_medical_conditions ? `<div class="section"><p class="section-label">Medical Conditions</p><div>${conditionChips}</div></div>` : ''}
      ${visibility.show_allergies ? `<div class="section"><p class="section-label">Allergies &amp; Reactions</p><div>${allergyChips}</div></div>` : ''}
      ${visibility.show_medications ? `<div class="section"><p class="section-label">Active Medications</p>${medicationCards}</div>` : ''}
      ${visibility.show_medical_directives ? `<div class="section"><p class="section-label">Medical Directive</p>${medicalDirectiveCards}</div>` : ''}
      ${visibility.show_primary_care_doctor && profile.primary_care_doctor ? `<div class="section"><p class="section-label">Primary Care Doctor</p><div style="background:#ffffff;border:1px solid #DDE7E1;border-radius:10px;padding:14px;"><div style="font-weight:700;font-size:16px;color:#1A2E22;">${htmlEscape(profile.primary_care_doctor)}</div>${profile.primary_care_doctor_phone ? `<div style="margin-top:4px;color:#5C6D5F;font-size:15px;">${htmlEscape(profile.primary_care_doctor_phone)}</div>` : ''}</div></div>` : ''}
      ${visibility.show_insurance && profile.insurance_provider ? `<div class="section"><p class="section-label">Insurance</p><div style="background:#ffffff;border:1px solid #DDE7E1;border-radius:10px;padding:14px;"><div style="font-weight:700;font-size:16px;color:#1A2E22;">${htmlEscape(profile.insurance_provider)}</div>${profile.insurance_policy_number ? `<div style="margin-top:4px;color:#5C6D5F;font-size:15px;">Policy: ${htmlEscape(profile.insurance_policy_number)}</div>` : ''}</div></div>` : ''}
      ${visibility.show_pinned_notes && profile.pinned_notes ? `<div class="section"><p class="section-label">Notes</p><div style="background:#FEF7E8;border:1px solid #E8B86D;border-radius:10px;padding:14px;color:#5C6D5F;font-size:15px;">${htmlEscape(profile.pinned_notes)}</div></div>` : ''}

      <div class="footer">
        <p style="margin:0;color:#5C6D5F;font-size:13px;">Last updated: ${htmlEscape(updatedAt)}</p>
        <p style="margin:6px 0 0 0;color:#1A2E22;font-size:13px;font-weight:600;">Information provided by Welluna. For emergencies call 911.</p>
      </div>
    </div>
  </body>
</html>`;
}

export async function GET(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  let response: Response;
  const apiUrl = buildEmergencyApiUrl(request, token);

  try {
    // A LunaTag scan is the one request here that somebody may be making in an emergency,
    // so it must not be the one Cloudflare mistakes for a bot. See `ssr-fetch`.
    response = await fetch(apiUrl, { cache: 'no-store', headers: SSR_FETCH_HEADERS });
  } catch (error) {
    // Log detailed error information for debugging
    console.error('Emergency QR card fetch failed:', {
      token,
      apiUrl,
      error: error instanceof Error ? error.message : String(error),
    });
    return new Response(notFoundHtml('This LunaTag\u2122 is unavailable right now.'), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  if (!response.ok) {
    const responseBody = await readResponseBodySnippet(response);
    console.warn('Emergency QR card API returned non-OK status:', {
      token,
      apiUrl,
      status: response.status,
      statusText: response.statusText,
      responseBody,
    });
    return new Response(notFoundHtml(response.status === 404 ? 'LunaTag\u2122 not found.' : 'This LunaTag\u2122 is unavailable right now.'), {
      status: response.status === 404 ? 404 : 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  let record: QrEmergencyCardRecord;
  try {
    record = (await response.json()) as QrEmergencyCardRecord;
  } catch (parseError) {
    console.error('Failed to parse emergency QR card response:', {
      token,
      contentType: response.headers.get('content-type'),
      error: parseError instanceof Error ? parseError.message : String(parseError),
    });
    return new Response(notFoundHtml('This LunaTag\u2122 is unavailable right now.'), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  if (!record || typeof record !== 'object' || !record.profile || !record.visibility || !record.emergency_preferences) {
    console.warn('Emergency QR card response validation failed:', {
      token,
      hasRecord: !!record,
      hasProfile: !!record?.profile,
      hasVisibility: !!record?.visibility,
      hasEmergencyPreferences: !!record?.emergency_preferences,
    });
    return new Response(notFoundHtml('This LunaTag\u2122 is unavailable right now.'), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  try {
    if (!hasAnyQrPreviewSection(record)) {
      return new Response(notFoundHtml('No information available.'), {
        status: 404,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'no-store, private',
          'X-Robots-Tag': 'noindex, nofollow',
        },
      });
    }
  } catch {
    return new Response(notFoundHtml('This LunaTag\u2122 is unavailable right now.'), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }

  try {
    return new Response(buildEmergencyHtml(record), {
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  } catch {
    return new Response(notFoundHtml('This LunaTag\u2122 is unavailable right now.'), {
      status: 200,
      headers: {
        'Content-Type': 'text/html; charset=utf-8',
        'Cache-Control': 'no-store, private',
        'X-Robots-Tag': 'noindex, nofollow',
      },
    });
  }
}
