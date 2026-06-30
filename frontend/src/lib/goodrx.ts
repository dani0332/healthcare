export function buildGoodRxEstimateUrl(medicationName: string, zipCode: string) {
  const query = medicationName.trim();
  const params = new URLSearchParams();

  params.set('query', query || 'medication');

  const normalizedZip = zipCode.trim();
  if (/^\d{5}$/.test(normalizedZip)) {
    params.set('location', normalizedZip);
  }

  return `https://www.goodrx.com/search?${params.toString()}`;
}
