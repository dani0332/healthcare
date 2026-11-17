import { mapCareProfileEntity } from './profiles.mapper';
import { mapPublicQrEmergencyPreferences, mapQrEmergencyPreferences } from '../qr/qr.mapper';

/**
 * Emergency contacts survive the round trip with every field they were given.
 *
 * The reported fault was that filling in a contact and pressing "Add contact" did not add
 * it. Part of that was the button, and part was here: a contact without a phone number was
 * dropped on the way to the database and on the way back out, silently. These lock the rule
 * that a name is enough, and that a contact's own visibility flag is honoured.
 */

const profileWith = (contacts: unknown[]) =>
  ({
    id: 'profile-1',
    ownerId: 'owner-1',
    fullName: 'Margaret Doyle',
    isSelf: false,
    relationship: null,
    gender: null,
    dateOfBirth: null,
    bloodType: null,
    medicalConditions: [],
    allergies: [],
    notes: null,
    zipCode: null,
    careSituation: null,
    emergencyContactName: 'Marcus Watkins',
    emergencyContactPhone: '3155558795',
    emergencyContactRelationship: 'Nephew',
    preferredHospitalName: null,
    preferredHospitalLocation: null,
    preferredLanguage: null,
    additionalEmergencyContacts: contacts,
    primaryCareDoctor: null,
    primaryCareDoctorPhone: null,
    insuranceProvider: null,
    insurancePolicyNumber: null,
    pinnedNotes: null,
    photoKey: null,
    createdAt: new Date('2026-01-01'),
    updatedAt: new Date('2026-01-01'),
  }) as never;

describe('emergency contacts', () => {
  it('keeps a contact that has a name but no phone number', () => {
    const mapped = mapCareProfileEntity(profileWith([{ name: 'Priya Raman', phone: '', relationship: 'Neighbour' }]));

    expect(mapped.additionalEmergencyContacts).toEqual([
      { name: 'Priya Raman', phone: '', relationship: 'Neighbour', showOnTag: true },
    ]);
  });

  it('keeps every field of every contact', () => {
    const mapped = mapCareProfileEntity(
      profileWith([
        { name: 'Dana Reyes', phone: '3155551212', relationship: 'Daughter' },
        { name: 'Sam Okafor', phone: '3155553434', relationship: 'Neighbour' },
      ]),
    );

    expect(mapped.additionalEmergencyContacts).toHaveLength(2);
    expect(mapped.additionalEmergencyContacts[1]).toEqual({
      name: 'Sam Okafor',
      phone: '3155553434',
      relationship: 'Neighbour',
      showOnTag: true,
    });
  });

  it('treats a missing visibility flag as visible, for contacts stored before it existed', () => {
    const preferences = mapQrEmergencyPreferences(profileWith([{ name: 'Dana Reyes', phone: '3155551212' }]));

    expect(preferences.emergency_contacts[0].show_on_tag).toBe(true);
  });

  it('publishes only the contacts whose own switch is on', () => {
    const preferences = mapPublicQrEmergencyPreferences(
      profileWith([
        { name: 'Dana Reyes', phone: '3155551212', showOnTag: false },
        { name: 'Sam Okafor', phone: '3155553434', showOnTag: true },
      ]),
      { showPreferredHospital: false, showPreferredLanguage: false, showAdditionalEmergencyContacts: true } as never,
    );

    expect(preferences.emergency_contacts.map((contact) => contact.name)).toEqual(['Sam Okafor']);
  });

  it('publishes nothing extra when the profile-wide switch is off', () => {
    const preferences = mapPublicQrEmergencyPreferences(
      profileWith([{ name: 'Sam Okafor', phone: '3155553434', showOnTag: true }]),
      { showPreferredHospital: false, showPreferredLanguage: false, showAdditionalEmergencyContacts: false } as never,
    );

    expect(preferences.emergency_contacts).toEqual([]);
  });
});
