export function buildGoodRxEstimateUrl(medicationName: string, zipCode: string) {
  const drugSlug = medicationName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');
  const normalizedZip = zipCode.trim();
  const params = new URLSearchParams();

  if (/^\d{5}$/.test(normalizedZip)) {
    params.set('location', normalizedZip);
  }

  return `https://www.goodrx.com/${drugSlug || 'drugs'}${params.toString() ? `?${params.toString()}` : ''}`;
}
