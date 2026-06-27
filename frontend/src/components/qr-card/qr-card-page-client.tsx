'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { authRoutes, profileRoutes } from '@/lib/routes';
import { formatQrDate } from '@/lib/qr-card';
import { getApiErrorMessage } from '@/lib/api-client';
import { ProfileSelectorNav } from '@/components/shared/profile-selector';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetQrCardQuery, useRegenerateQrTokenMutation } from '@/store/api/qrApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { QrEmergencyPreferences, QrVisibility } from '@/types/qr';
import { QrCardContent } from './qr-card-content';
import { QrPreview } from './qr-preview';
import { QrVisibilityControls } from './qr-visibility-controls';

export function QrCardPageClient() {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const queryProfileId = searchParams.get('profileId');
  const { data: profiles = [], isLoading: isProfilesLoading } = useGetProfilesQuery();
  const [previewVisibility, setPreviewVisibility] = useState<QrVisibility | null>(null);
  const [previewPreferences, setPreviewPreferences] = useState<QrEmergencyPreferences | null>(null);
  const [regenerateQrToken, { isLoading: isRegenerating }] = useRegenerateQrTokenMutation();

  useEffect(() => {
    const queryProfile = profiles.find((profile) => profile.id === queryProfileId);
    const nextProfile = queryProfile ?? profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null;

    if (nextProfile && nextProfile.id !== activeProfileId) {
      dispatch(setActiveProfileId(nextProfile.id));
    }
  }, [activeProfileId, dispatch, profiles, queryProfileId]);

  const activeProfile = useMemo(
    () => profiles.find((profile) => profile.id === queryProfileId) ?? profiles.find((profile) => profile.id === activeProfileId) ?? profiles[0] ?? null,
    [activeProfileId, profiles, queryProfileId],
  );

  const { data: qrCard, isLoading, isFetching, isError, refetch } = useGetQrCardQuery(activeProfile?.id ?? '', {
    skip: !activeProfile?.id,
  });

  useEffect(() => {
    if (qrCard?.visibility) {
      setPreviewVisibility(qrCard.visibility);
    }
  }, [qrCard?.visibility]);

  useEffect(() => {
    if (qrCard?.emergency_preferences) {
      setPreviewPreferences(qrCard.emergency_preferences);
    }
  }, [qrCard?.emergency_preferences]);

  const isOnboarding = searchParams.get('onboarding') === 'true';
  const lastUpdated = qrCard?.last_updated ? formatQrDate(qrCard.last_updated) : null;
  const qrUrl = qrCard?.qr_url ?? '';

  async function handleRegenerateToken() {
    if (!activeProfile?.id) {
      return;
    }

    try {
      await regenerateQrToken(activeProfile.id).unwrap();
      await refetch();
      toast.success('A fresh emergency QR code is ready.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not regenerate the QR code.'));
    }
  }

  if (isProfilesLoading) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading profiles...
      </section>
    );
  }

  if (!profiles.length) {
    return (
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl font-medium text-[#1a2e22]">Create a care profile first</h2>
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">QR emergency cards are attached to care profiles. Create a profile first, then return here to set what first responders can see.</p>
        <Link href="/profiles/new" className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6a9e7a]">
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          QR card for {qrCard?.elder_name ?? activeProfile?.fullName ?? 'Care profile'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">Print this card and keep it accessible for first responders.</p>

        {isOnboarding ? (
          <div className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm">
            <p className="text-sm font-semibold text-[#1A2E22]">Let&apos;s set up your emergency card</p>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              You said emergency information was your biggest concern. Configure what first responders can see when they scan your QR code.
            </p>
          </div>
        ) : null}

        {profiles.length > 1 ? (
          <div className="mt-6">
            <ProfileSelectorNav
              profiles={profiles.map((profile) => ({
                id: profile.id,
                full_name: profile.fullName,
                date_of_birth: profile.dateOfBirth,
              }))}
              selectedProfileId={activeProfile?.id ?? ''}
            />
          </div>
        ) : null}
      </section>

      <section className="rounded-[1.75rem] border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
          <button
            type="button"
            onClick={handleRegenerateToken}
            disabled={isRegenerating || !activeProfile?.id}
            className="inline-flex items-center justify-center rounded-lg border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] shadow-sm transition hover:bg-[#F3EEE8] disabled:opacity-60"
          >
            {isRegenerating ? 'Refreshing...' : 'Regenerate code'}
          </button>
        </div>

        {isLoading || isFetching ? (
          <div className="rounded-xl border border-[#E8E0D8] bg-white px-6 py-10 text-center text-[#5C6D5F]">Loading QR card...</div>
        ) : isError || !qrCard ? (
          <div className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">We could not load the QR emergency card. Please refresh and try again.</div>
        ) : (
          <div className="space-y-6">
            {qrUrl ? <QrCardContent elderName={qrCard.elder_name} qrUrl={qrUrl} lastUpdated={lastUpdated} /> : null}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,420px)]">
              <QrPreview
                profile={qrCard.profile}
                medications={qrCard.medications}
                visibility={previewVisibility ?? qrCard.visibility}
                emergencyPreferences={previewPreferences ?? qrCard.emergency_preferences}
              />
              <div className="space-y-6">
                <section className="rounded-[1.5rem] border border-[#E8E0D8] bg-white p-5 shadow-sm">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#7BAE8A]">Profile-managed details</p>
                  <h2 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-xl text-[#1A2E22]">
                    Hospital, language, and contacts
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[#5C6D5F]">
                    Emergency contacts, preferred hospital, and preferred language come from the care profile so the QR card stays aligned with the profile record.
                  </p>
                  <Link
                    href={profileRoutes.edit(qrCard.profile_id)}
                    className="mt-4 inline-flex rounded-full bg-[#7BAE8A] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#4A7A5C]"
                  >
                    Edit profile emergency details
                  </Link>
                </section>
                <QrVisibilityControls
                  profileId={qrCard.profile_id}
                  initialVisibility={qrCard.visibility}
                  onVisibilityChange={(nextVisibility) => setPreviewVisibility(nextVisibility)}
                />
              </div>
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={authRoutes.dashboard} className="font-medium text-[#45785A] underline-offset-2 hover:underline">
            Back to dashboard
          </Link>
        </p>
      </section>
    </div>
  );
}
