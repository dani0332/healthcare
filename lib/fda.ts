/**
 * OpenFDA NDC search for medication name autocomplete.
 * https://open.fda.gov/apis/drug/ndc/
 */

type NdcResult = {
  brand_name?: unknown;
  generic_name?: unknown;
};

function pickString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (Array.isArray(value)) {
    return value
      .map((v) => String(v).trim())
      .filter(Boolean)
      .join(", ");
  }
  if (value == null) return "";
  return String(value).trim();
}

function formatSuggestion(brand: string, generic: string): string | null {
  const b = brand.trim();
  const g = generic.trim();
  if (b && g && b.toLowerCase() !== g.toLowerCase()) {
    return `${b} (${g})`;
  }
  if (b) return b;
  if (g) return g;
  return null;
}

function dedupeCaseInsensitive(suggestions: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const s of suggestions) {
    const t = s.trim();
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  out.sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  return out.slice(0, 8);
}

async function fetchNdcResults(
  field: "brand_name" | "generic_name",
  query: string,
): Promise<NdcResult[]> {
  const url = `https://api.fda.gov/drug/ndc.json?search=${field}:${encodeURIComponent(query)}*&limit=8`;
  const res = await fetch(url);
  if (!res.ok) return [];
  let data: unknown;
  try {
    data = await res.json();
  } catch {
    return [];
  }
  if (!data || typeof data !== "object") return [];
  const results = (data as { results?: unknown }).results;
  if (!Array.isArray(results)) return [];
  return results as NdcResult[];
}

async function fetchSuggestionsForQuery(query: string): Promise<string[]> {
  const trimmed = query.trim();
  if (trimmed.length < 3) return [];

  try {
    const [brandResults, genericResults] = await Promise.all([
      fetchNdcResults("brand_name", trimmed),
      fetchNdcResults("generic_name", trimmed),
    ]);

    const suggestions: string[] = [];

    for (const row of [...brandResults, ...genericResults]) {
      const brand = pickString(row.brand_name);
      const generic = pickString(row.generic_name);
      const line = formatSuggestion(brand, generic);
      if (line) suggestions.push(line);
    }

    return dedupeCaseInsensitive(suggestions);
  } catch {
    return [];
  }
}

let debounceTimer: ReturnType<typeof setTimeout> | null = null;
let invalidatePending: (() => void) | null = null;
let fetchGeneration = 0;

/**
 * Returns autocomplete suggestions from OpenFDA NDC.
 * Debounced 300ms; superseded requests resolve to [].
 * Never throws; returns [] on short query, API error, or network failure.
 */
export function searchMedications(query: string): Promise<string[]> {
  const q = query.trim();
  if (q.length < 3) {
    if (debounceTimer) {
      clearTimeout(debounceTimer);
      debounceTimer = null;
    }
    fetchGeneration += 1;
    invalidatePending?.();
    invalidatePending = null;
    return Promise.resolve([]);
  }

  invalidatePending?.();
  fetchGeneration += 1;
  const generation = fetchGeneration;

  return new Promise((resolve) => {
    let settled = false;
    const settle = (value: string[]) => {
      if (!settled) {
        settled = true;
        resolve(value);
      }
    };

    invalidatePending = () => settle([]);

    if (debounceTimer) {
      clearTimeout(debounceTimer);
    }

    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      void (async () => {
        try {
          const results = await fetchSuggestionsForQuery(q);
          if (generation !== fetchGeneration) {
            settle([]);
            return;
          }
          settle(results);
        } catch {
          settle([]);
        }
      })();
    }, 300);
  });
}
