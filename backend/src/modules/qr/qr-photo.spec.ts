import { mapPublicQrProfileSnapshot, mapQrProfileSnapshot } from './qr.mapper';
import type { CareProfileEntity } from '../profiles/entities/care-profile.entity';
import type { QrVisibilityEntity } from './entities/qr-visibility.entity';

/**
 * The care recipient's photo on LunaTag.
 *
 * The page showed a hardcoded "NC" over every profile, so it said the same two letters
 * whoever it was about. The photo now comes from the profile — and, just as importantly,
 * does not come through on the public emergency card, which anyone holding the link can
 * read.
 */
describe('LunaTag profile photo', () => {
  const profile = {
    fullName: 'David Johnson',
    photoKey: 'profiles/david.jpg',
    gender: 'male',
    dateOfBirth: '1945-10-30',
    bloodType: 'unknown',
    medicalConditions: [],
    allergies: [],
  } as unknown as CareProfileEntity;

  const storage = { buildImageUrl: (key: string) => `https://cdn.example.com/${key}` };

  it("builds the photo URL from the profile's stored key", () => {
    const snapshot = mapQrProfileSnapshot(profile, storage);

    // Derived on every read rather than cached, so replacing the picture shows here with
    // nothing to invalidate — which is what was reported as the image never updating.
    expect(snapshot.photo_url).toBe('https://cdn.example.com/profiles/david.jpg');
  });

  it('reports no photo when none is uploaded, so the initials fallback is reachable', () => {
    const snapshot = mapQrProfileSnapshot({ ...profile, photoKey: null } as CareProfileEntity, storage);

    expect(snapshot.photo_url).toBeNull();
  });

  it('carries the gender the profile records', () => {
    expect(mapQrProfileSnapshot(profile, storage).gender).toBe('male');
  });

  it('never puts the photo on the public emergency card', () => {
    const everythingVisible = {
      showAge: true,
      showDateOfBirth: true,
      showBloodType: true,
      showMedicalConditions: true,
      showAllergies: true,
      showEmergencyContactName: true,
      showEmergencyContactPhone: true,
      showPrimaryCareDoctor: true,
      showInsurance: true,
      showPinnedNotes: true,
    } as unknown as QrVisibilityEntity;

    const snapshot = mapPublicQrProfileSnapshot(profile, everythingVisible);

    // Even with every toggle on. There is no switch for this because it was never offered,
    // and a photograph behind a bearer link is not a default to pick on someone's behalf.
    expect(snapshot.photo_url).toBeNull();
    expect(snapshot.gender).toBeNull();
  });
});
