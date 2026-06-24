export function buildGoodRxEstimateUrl(medicationName: string, zipCode: string) {
  const slug = medicationName
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-');

  return `https://www.goodrx.com/${slug || 'drug'}?location=${encodeURIComponent(zipCode.trim())}`;
}
