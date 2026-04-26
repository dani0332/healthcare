import type { Metadata } from 'next'
import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'
import { WellWishForm } from './well-wish-form'

type Props = {
  params: Promise<{ slug: string }>
}

function firstName(fullName: string | null) {
  const base = (fullName ?? '').trim()
  if (!base) return 'Care Recipient'
  return base.split(/\s+/)[0] ?? 'Care Recipient'
}

async function loadBySlug(slug: string) {
  const supabase = await createClient()
  const { data: vis } = await supabase
    .from('qr_visibility')
    .select('profile_id, public_page_bio, public_slug, well_wishes_enabled')
    .eq('public_slug', slug)
    .single()

  if (!vis || !vis.well_wishes_enabled) return null

  const { data: profile } = await supabase
    .from('care_profiles')
    .select('id, full_name')
    .eq('id', vis.profile_id)
    .single()

  const { data: wishes } = await supabase
    .from('well_wishes')
    .select('id, sender_name, message, created_at')
    .eq('profile_id', vis.profile_id)
    .eq('status', 'approved')
    .order('created_at', { ascending: false })

  return {
    profileId: vis.profile_id as string,
    firstName: firstName((profile?.full_name as string | null) ?? null),
    bio: (vis.public_page_bio as string | null) ?? null,
    wishes: (wishes ?? []) as {
      id: string
      sender_name: string
      message: string
      created_at: string
    }[],
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const data = await loadBySlug(slug)
  const f = data?.firstName ?? 'Care'
  return {
    title: `${f}'s Care Page | KinCare`,
    robots: {
      index: false,
      follow: false,
    },
  }
}

export default async function PublicCareCirclePage({ params }: Props) {
  const { slug } = await params
  const data = await loadBySlug(slug)

  if (!data) {
    return (
      <main className="min-h-screen bg-[#F3EEE8] px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-2xl">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#45785A] hover:underline underline-offset-2"
          >
            ← Back to home
          </Link>
          <div className="mt-8 rounded-2xl border border-[#E8E0D8] bg-white p-6">
            <h1 className="font-display text-lg font-medium text-[#1A2E22]">
              This page is not available
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#5C6D5F]">
              The care page link may be disabled, expired, or incorrect.
            </p>
          </div>
        </div>
      </main>
    )
  }

  return (
    <main className="min-h-screen bg-[#F3EEE8]">
      <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
        <Link href="/" className="font-display text-xl tracking-[-0.02em]">
          <span className="font-semibold text-[#7BAE8A]">Kin</span>
          <span className="font-normal text-[#1A2E22]">Care</span>
        </Link>

        <section className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#7BAE8A]">Care Circle</p>
          <h1 className="font-display mt-2 text-3xl font-medium tracking-[-0.02em] text-[#1A2E22]">
            {data.firstName}&apos;s Care Page
          </h1>
          {data.bio?.trim() ? (
            <p className="mt-2 text-sm leading-relaxed text-[#5C6D5F]">{data.bio.trim()}</p>
          ) : null}
        </section>

        <section className="mt-6 rounded-2xl border border-[#E8E0D8] bg-white p-6 shadow-sm">
          <h2 className="font-display text-2xl text-[#1A2E22]">Well-Wishes</h2>
          {data.wishes.length === 0 ? (
            <p className="mt-3 text-sm text-[#8A9A8D]">Be the first to send your well wishes</p>
          ) : (
            <div className="mt-4 space-y-3">
              {data.wishes.map((wish) => (
                <article key={wish.id} className="rounded-xl border border-[#E8E0D8] bg-[#FDF8F4] p-4">
                  <p className="font-medium text-[#1A2E22]">{wish.sender_name}</p>
                  <p className="mt-1 text-sm leading-relaxed text-[#1A2E22]">{wish.message}</p>
                  <p className="mt-2 text-xs text-[#8A9A8D]">
                    {new Date(wish.created_at).toLocaleDateString(undefined, {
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
          <WellWishForm profileId={data.profileId} />
        </section>

        <section className="mt-12 border-t border-[#E8E0D8] py-8 text-center">
          <p className="font-display text-sm font-semibold text-[#1A2E22]">KinCare</p>
          <p className="mt-1 text-xs text-[#5C6D5F]">Care, coordinated. Family, connected.</p>
          <p className="mt-1 text-xs text-[#5C6D5F]">
            Coordinating care for a loved one? KinCare is free to get started.
          </p>
          <a
            href="https://kincare.app/signup"
            className="mt-3 inline-block rounded-lg bg-[#7BAE8A] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#4A7A5C]"
          >
            Create your free care page →
          </a>
        </section>
      </div>
    </main>
  )
}
