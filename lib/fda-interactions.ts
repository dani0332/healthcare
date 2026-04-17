/**
 * OpenFDA drug label interaction checks (server-side only).
 * https://open.fda.gov/apis/drug/label/
 */

export type InteractionWarning = {
  medication1: string;
  medication2: string;
  medication1Id: string;
  medication2Id: string;
  severity: "mild" | "moderate" | "severe";
  /** Full interaction text from the label (for display / truncation in UI). */
  description: string;
  source: "OpenFDA";
};

const FDA_BASE = "https://api.fda.gov/drug/label.json";

type FdaLabelResponse = {
  results?: Array<{
    drug_interactions?: string[] | string;
    openfda?: {
      brand_name?: string[];
      generic_name?: string[];
    };
  }>;
};

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function extractInteractionText(result: { drug_interactions?: string[] | string } | undefined): string {
  const raw = result?.drug_interactions;
  if (raw == null) return "";
  if (Array.isArray(raw)) return raw.map((s) => String(s).trim()).filter(Boolean).join("\n\n");
  return String(raw).trim();
}

async function fetchJson(url: string): Promise<FdaLabelResponse | null> {
  try {
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as FdaLabelResponse;
    return data;
  } catch {
    return null;
  }
}

/** Prefer brand name search, then generic name; uses wildcard suffix for partial match. */
async function fetchDrugInteractionsField(drugName: string): Promise<string> {
  const clean = drugName.trim();
  if (!clean) return "";

  const brandQuery = `openfda.brand_name:${clean}*`;
  await sleep(200);
  let url = `${FDA_BASE}?search=${encodeURIComponent(brandQuery)}&limit=1`;
  let data = await fetchJson(url);
  let text = extractInteractionText(data?.results?.[0]);
  if (text) return text;

  const genericQuery = `openfda.generic_name:${clean}*`;
  await sleep(200);
  url = `${FDA_BASE}?search=${encodeURIComponent(genericQuery)}&limit=1`;
  data = await fetchJson(url);
  text = extractInteractionText(data?.results?.[0]);
  if (text) return text;

  const first = clean.split(/\s+/)[0];
  if (first && first !== clean && first.length > 2) {
    await sleep(200);
    url = `${FDA_BASE}?search=${encodeURIComponent(`openfda.brand_name:${first}*`)}&limit=1`;
    data = await fetchJson(url);
    text = extractInteractionText(data?.results?.[0]);
    if (text) return text;

    await sleep(200);
    url = `${FDA_BASE}?search=${encodeURIComponent(`openfda.generic_name:${first}*`)}&limit=1`;
    data = await fetchJson(url);
    text = extractInteractionText(data?.results?.[0]);
  }

  return text;
}

function classifySeverity(text: string): "mild" | "moderate" | "severe" {
  const t = text.toLowerCase();
  const severe = /\b(serious|severe|fatal|contraindicated|avoid|death)\b/i;
  const moderate = /\b(caution|monitor|increase|decrease|reduce|adjust)\b/i;
  if (severe.test(t)) return "severe";
  if (moderate.test(t)) return "moderate";
  return "mild";
}

function nameAppearsInText(haystackLower: string, drugName: string): boolean {
  const n = drugName.trim();
  if (n.length < 2) return false;
  const d = n.toLowerCase();
  if (d.length >= 4) {
    const escaped = d.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    try {
      return new RegExp(`\\b${escaped}\\b`, "i").test(haystackLower);
    } catch {
      /* fall through */
    }
  }
  return haystackLower.includes(d);
}

function pairKey(id1: string, id2: string): string {
  return id1 < id2 ? `${id1}::${id2}` : `${id2}::${id1}`;
}

/**
 * Checks up to 8 medications against OpenFDA label drug_interactions text.
 * Never throws; returns [] on total failure.
 */
export async function checkDrugInteractions(
  medications: Array<{ id: string; name: string }>,
): Promise<InteractionWarning[]> {
  const list = medications
    .filter((m) => m.id?.trim() && m.name?.trim())
    .slice(0, 8);

  if (list.length < 2) return [];

  const warnings: InteractionWarning[] = [];
  const seenPairs = new Set<string>();

  try {
    for (const med of list) {
      let interactionText: string;
      try {
        interactionText = await fetchDrugInteractionsField(med.name);
      } catch {
        interactionText = "";
      }

      if (!interactionText) continue;

      const lower = interactionText.toLowerCase();

      for (const other of list) {
        if (other.id === med.id) continue;
        if (!nameAppearsInText(lower, other.name)) continue;

        const pk = pairKey(med.id, other.id);
        if (seenPairs.has(pk)) continue;
        seenPairs.add(pk);

        const [first, second] =
          med.name.localeCompare(other.name, undefined, { sensitivity: "base" }) <= 0 ? [med, other] : [other, med];

        warnings.push({
          medication1: first.name,
          medication2: second.name,
          medication1Id: first.id,
          medication2Id: second.id,
          severity: classifySeverity(interactionText),
          description: interactionText,
          source: "OpenFDA",
        });
      }
    }
  } catch {
    return [];
  }

  return warnings;
}
