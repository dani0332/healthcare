'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { authRoutes } from '@/lib/routes';
import { formatQrDate, normalizeQrVisibility } from '@/lib/qr-card';
import { getApiErrorMessage } from '@/lib/api-client';
import { useGetProfilesQuery } from '@/store/api/profilesApi';
import { useGetQrCardQuery, useRegenerateQrTokenMutation } from '@/store/api/qrApi';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { selectActiveProfileId, setActiveProfileId } from '@/store/slices/profileSlice';
import type { QrCardRecord, QrVisibility } from '@/types/qr';
import { QrCardContent } from './qr-card-content';
import { QrCardNewLayout } from './qr-card-new-layout';
import { QrPreview } from './qr-preview';
import { QrVisibilityControls } from './qr-visibility-controls';

function buildPublicEmergencyUrl(qrCard: QrCardRecord | null | undefined, publicOrigin: string) {
  if (!qrCard) {
    return '';
  }

  const emergencyPath = qrCard.emergency_path?.trim();
  const publicPath = emergencyPath?.startsWith('/emergency/')
    ? emergencyPath
    : qrCard.emergency_token
      ? `/emergency/${encodeURIComponent(qrCard.emergency_token)}`
      : '';

  if (publicPath) {
    if (publicOrigin) {
      return new URL(publicPath, publicOrigin).toString();
    }

    return '';
  }

  return qrCard.qr_url?.trim() ?? '';
}

export function QrCardPageClient() {
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const activeProfileId = useAppSelector(selectActiveProfileId);
  const queryProfileId = searchParams.get('profileId');
  const { data: profiles = [], isLoading: isProfilesLoading } = useGetProfilesQuery();
  const [previewVisibility, setPreviewVisibility] = useState<QrVisibility | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [publicOrigin, setPublicOrigin] = useState('');
  const [regenerateQrToken, { isLoading: isRegenerating }] = useRegenerateQrTokenMutation();

  useEffect(() => {
    setPublicOrigin(window.location.origin);
  }, []);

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
      setPreviewVisibility(normalizeQrVisibility(qrCard.visibility));
    }
  }, [qrCard?.visibility]);

  const isOnboarding = searchParams.get('onboarding') === 'true';
  const lastUpdated = qrCard?.last_updated ? formatQrDate(qrCard.last_updated) : null;
  const qrUrl = buildPublicEmergencyUrl(qrCard, publicOrigin);
  const canEditQrCard = Boolean(activeProfile?.canEdit);

  async function handleRegenerateToken() {
    if (!activeProfile?.id) {
      return;
    }

    try {
      await regenerateQrToken(activeProfile.id).unwrap();
      await refetch();
      toast.success('A fresh LunaTag™ code is ready.');
    } catch (error) {
      toast.error(getApiErrorMessage(error, 'We could not regenerate the QR code.'));
    }
  }

  function handlePreviewCard() {
    setPreviewOpen(true);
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
        <p className="mt-3 text-sm leading-6 text-[#5c6d5f]">LunaTag™ is attached to care profiles. Create a profile first, then return here to set what first responders can see.</p>
        <Link href="/profiles/new" className="mt-5 inline-flex rounded-full bg-[#3B6B4E] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#315C42]">
          Create profile
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      {qrCard && !isLoading && !isError && qrUrl ? (
        <>
          <QrCardNewLayout
            qrCard={qrCard}
            qrUrl={qrUrl}
            lastUpdated={lastUpdated}
            canEdit={canEditQrCard}
            isRegenerating={isRegenerating}
            onRegenerate={handleRegenerateToken}
            onPreviewCard={handlePreviewCard}
          />
        </>
      ) : null}

      <p className="mb-[-0.5rem] text-[11px] font-bold uppercase tracking-[0.18em] text-[#315C42]">Old Layout</p>
      <section className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#3B6B4E]">Welluna</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          LunaTag™ for {qrCard?.elder_name ?? activeProfile?.fullName ?? 'Care profile'}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
          Every Welluna profile generates a LunaTag™ code that lives on your phone, your wallet, or your fridge.
          When a first responder scans it, they instantly see your loved one's medications, allergies, blood type, and
          emergency contacts. No app. No login. No delay.
        </p>

        {isOnboarding ? (
          <div className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white px-5 py-4 shadow-sm">
            <p className="text-sm font-semibold text-[#1A2E22]">Let&apos;s set up your LunaTag™</p>
            <p className="mt-1 text-sm text-[#5C6D5F]">
              You said emergency information was your biggest concern. Configure what first responders can see when they scan your QR code.
            </p>
          </div>
        ) : null}

      </section>

      <section className="rounded-[1.75rem] border border-[#3B6B4E]/25 bg-linear-to-br from-white to-[#3B6B4E]/[0.06] p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)] sm:p-8">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
          <div className="h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
          {canEditQrCard ? (
            <button
              type="button"
              onClick={handleRegenerateToken}
              disabled={isRegenerating || !activeProfile?.id}
              className="inline-flex items-center justify-center rounded-lg border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] shadow-sm transition hover:bg-[#F3EEE8] disabled:opacity-60"
            >
              {isRegenerating ? 'Refreshing...' : 'Regenerate code'}
            </button>
          ) : (
            <span className="inline-flex items-center justify-center rounded-lg border border-[#E8E0D8] bg-white px-4 py-2 text-sm font-semibold text-[#5C6D5F] shadow-sm">
              View-only access
            </span>
          )}
        </div>

        {(isLoading || isFetching) && !qrCard ? (
          <div className="rounded-xl border border-[#E8E0D8] bg-white px-6 py-10 text-center text-[#5C6D5F]">Loading LunaTag™...</div>
        ) : isError || !qrCard ? (
          <div className="rounded-xl border border-[#c45c4a]/25 bg-[#fdf4f2] px-4 py-3 text-sm text-[#7a3d32]">We could not load LunaTag™. Please refresh and try again.</div>
        ) : (
          <div className="space-y-6">
            {qrUrl ? <QrCardContent elderName={qrCard.elder_name} qrUrl={qrUrl} lastUpdated={lastUpdated} onPreviewCard={handlePreviewCard} /> : null}

            <div className="grid gap-6 xl:grid-cols-[minmax(0,1.1fr)_minmax(320px,420px)]">
              <QrPreview
                profile={qrCard.profile}
                medications={qrCard.medications}
                medicalDirectives={qrCard.medical_directives ?? []}
                visibility={previewVisibility ?? normalizeQrVisibility(qrCard.visibility)}
                emergencyPreferences={qrCard.emergency_preferences}
              />
              {canEditQrCard ? (
                <div className="space-y-6">
                  <QrVisibilityControls
                    profileId={qrCard.profile_id}
                    initialVisibility={normalizeQrVisibility(qrCard.visibility)}
                    onVisibilityChange={(nextVisibility) => setPreviewVisibility(nextVisibility)}
                  />
                </div>
              ) : null}
            </div>
          </div>
        )}

        <p className="mt-6 text-center text-sm text-[#5c6d5f]">
          <Link href={authRoutes.dashboard} className="font-medium text-[#315C42] underline-offset-2 hover:underline">
            Back to dashboard
          </Link>
        </p>
      </section>

      {previewOpen && qrCard ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#20362C]/55 px-4 py-6" role="dialog" aria-modal="true" aria-label="QR card preview">
          <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-[#DDE7E1] bg-[#F8FBF9] p-4 shadow-[0_24px_70px_rgba(32,54,44,0.24)] sm:p-6">
            <div className="mb-4 flex items-center justify-between gap-4">
              <h2 className="text-2xl font-semibold tracking-[-0.02em] text-[#1F3328]">Card preview</h2>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#DDE7E1] bg-white text-[#315C42] transition hover:bg-[#EAF5ED] focus:outline-none focus:ring-2 focus:ring-[#108135]/20"
                aria-label="Close preview"
              >
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden>
                  <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            </div>
            <QrPreview
              profile={qrCard.profile}
              medications={qrCard.medications}
              medicalDirectives={qrCard.medical_directives ?? []}
              visibility={previewVisibility ?? normalizeQrVisibility(qrCard.visibility)}
              emergencyPreferences={qrCard.emergency_preferences}
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
