'use client';

import Link from 'next/link';
import { useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { ChatInterface } from '@/components/ai/chat-interface';
import { ProfileSelectorNav } from '@/components/shared/profile-selector';
import { useGetProfilesQuery } from '@/store/api/profilesApi';

function readParam(value: string | null) {
  return value?.trim() || null;
}

export default function AskPage() {
  const searchParams = useSearchParams();
  const selectedProfileId = readParam(searchParams.get('profileId'));
  const { data: profiles = [], isLoading, isError } = useGetProfilesQuery();

  const activeProfile = useMemo(() => {
    if (!profiles.length) return null;
    return profiles.find((profile) => profile.id === selectedProfileId) ?? profiles[0] ?? null;
  }, [profiles, selectedProfileId]);

  const selectorProfiles = profiles.map((profile) => ({
    id: profile.id,
    full_name: profile.fullName,
    date_of_birth: profile.dateOfBirth,
  }));

  if (isLoading) {
    return (
      <main className="min-h-[60vh] rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#5c6d5f] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        Loading WellunaCare AI...
      </main>
    );
  }

  if (isError) {
    return (
      <main className="min-h-[60vh] rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 text-sm text-[#9b4336] shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        We could not load your care profiles right now.
      </main>
    );
  }

  if (!activeProfile) {
    return (
      <main className="rounded-[1.75rem] border border-[#e8e0d8] bg-white p-6 shadow-[0_18px_40px_rgba(26,46,34,0.08)]">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
        <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">
          Ask about this care profile
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">Create a care profile first so WellunaCare AI can use the right medication and appointment context.</p>
        <Link href="/profiles/new" className="mt-5 inline-flex rounded-full bg-[#7BAE8A] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#6a9e7a]">
          Create profile
        </Link>
      </main>
    );
  }

  const pageTitle = activeProfile.fullName ? `Ask about ${activeProfile.fullName}'s care` : 'Ask about this care profile';
  const elderNameForChat = activeProfile.fullName?.trim() || 'someone you support';

  return (
    <main className="mx-auto w-full max-w-2xl">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">WellunaCare</p>
      <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1a2e22]">{pageTitle}</h1>
      <p className="mt-2 text-sm leading-relaxed text-[#5c6d5f]">
        WellunaCare AI uses your profile, medications, and appointments to give practical, plain-language guidance. It is not a substitute for a clinician.
      </p>

      {selectorProfiles.length > 1 ? (
        <div className="mt-6">
          <ProfileSelectorNav profiles={selectorProfiles} selectedProfileId={activeProfile.id} />
        </div>
      ) : null}

      <div className="mt-8 rounded-2xl border border-[#7BAE8A]/25 bg-linear-to-br from-white to-[#7BAE8A]/[0.06] p-6 shadow-sm sm:p-8">
        <div className="mb-6 h-1 w-16 rounded-full bg-[#F2A97E]" aria-hidden />
        <ChatInterface profileId={activeProfile.id} elderName={elderNameForChat} />
      </div>

      <p className="mt-6 text-center text-sm text-[#5c6d5f]">
        <Link href="/dashboard" className="font-medium text-[#45785A] underline-offset-2 hover:underline">
          Back to dashboard
        </Link>
      </p>
    </main>
  );
}
