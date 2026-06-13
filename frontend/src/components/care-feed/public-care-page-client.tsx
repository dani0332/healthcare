'use client';

import Link from 'next/link';
import { BrandLogo } from '@/components/layout/brand-logo';
import { useGetPublicCarePageQuery } from '@/store/api/careFeedApi';
import { PublicWellWishForm } from './public-well-wish-form';

type Props = {
  slug: string;
};

export function PublicCarePageClient({ slug }: Props) {
  const { data, isLoading, isError } = useGetPublicCarePageQuery(slug, {
    skip: !slug,
  });

  if (isLoading) {
    return (
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl rounded-2xl border border-[#E8E0D8] bg-white p-6">
          <p className="text-sm text-[#5C6D5F]">Loading care page...</p>
        </div>
      </main>
    );
  }

  if (isError || !data) {
    return (
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] underline-offset-2 hover:underline"
          >
            ← Back to home
          </Link>
          <div className="mt-8 rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h1 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-lg font-medium text-[#1A2E22]">
              This page is not available
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              The care page link may be disabled, expired, or incorrect.
            </p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <BrandLogo ariaLabel="WellunaCare home" priority />

        <section className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Care Circle</p>
          <h1 className="mt-2 font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            {data.firstName}&apos;s Care Page
          </h1>
          {data.bio?.trim() ? (
            <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">{data.bio.trim()}</p>
          ) : null}
        </section>

        <section className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <h2 className="font-[family-name:var(--font-lora),ui-serif,Georgia,serif] text-2xl text-[#1A2E22]">
            Well-Wishes
          </h2>
          {data.wishes.length === 0 ? (
            <p className="mt-3 text-sm text-[#8A9A8D]">Be the first to send your well wishes</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.wishes.map((wish) => (
                <article key={wish.id} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
                  <p className="font-medium text-[#1A2E22]">{wish.senderName}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#1A2E22]">{wish.message}</p>
                  <p className="mt-2 text-xs text-[#8A9A8D]">
                    {new Date(wish.createdAt).toLocaleDateString(undefined, {
                      month: 'long',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </p>
                </article>
              ))}
            </div>
          )}
        </section>

        <section className="mt-6">
          <PublicWellWishForm profileId={data.profileId} />
        </section>

        <section className="mt-12 border-t border-[#E8E0D8] py-8 text-center">
          <p className="text-sm font-semibold text-[#1A2E22]">WellunaCare</p>
          <p className="mt-1 text-xs text-[#5C6D5F]">Care, coordinated. Family, connected.</p>
          <p className="mt-1 text-xs text-[#5C6D5F]">
            Coordinating care for a loved one? WellunaCare is free to get started.
          </p>
          <Link
            href="/signup"
            className="mt-3 inline-block rounded-lg bg-[#7BAE8A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4A7A5C]"
          >
            Create your free care page →
          </Link>
        </section>
      </div>
    </main>
  );
}
