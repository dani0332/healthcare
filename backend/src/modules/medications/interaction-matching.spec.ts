import { medicationSearchTerms } from './medications.service';

describe('medication name matching for interaction checks', () => {
  it('reduces a bottle label to the ingredient', () => {
    // The reported failure: warfarin's FDA label names aspirin, but the stored medication was
    // "Aspirin 81mg", so the search looked for that whole phrase and found nothing.
    expect(medicationSearchTerms('Aspirin 81mg')).toEqual(['aspirin']);
    expect(medicationSearchTerms('Warfarin Sodium 5 mg tablet')).toEqual(['warfarin']);
  });

  it('handles strength written with and without a space', () => {
    expect(medicationSearchTerms('Metformin 500mg')).toEqual(['metformin']);
    expect(medicationSearchTerms('Metformin 500 mg')).toEqual(['metformin']);
  });

  it('keeps both ingredients of a combination product', () => {
    expect(medicationSearchTerms('Aspirin-Dipyridamole')).toEqual(['aspirin', 'dipyridamole']);
  });

  it('drops dose forms and salts rather than searching for them', () => {
    // Searching a label for "tablet" or "sodium" would match almost every drug.
    expect(medicationSearchTerms('Levothyroxine Sodium 50 mcg tablets')).toEqual(['levothyroxine']);
  });

  it('returns nothing searchable when only a strength was entered', () => {
    expect(medicationSearchTerms('10 mg')).toEqual([]);
  });

  it('is unaffected by case and stray punctuation', () => {
    expect(medicationSearchTerms('  LISINOPRIL (10mg).  ')).toEqual(['lisinopril']);
  });
});
