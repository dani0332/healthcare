import { PublicCarePageClient } from '@/components/care-feed/public-care-page-client';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Care Page | WellunaCare',
  robots: {
    index: false,
    follow: false,
  },
};

type Props = {
  params: Promise<{ slug: string }>;
};

export default async function PublicCareCirclePage({ params }: Props) {
  const { slug } = await params;
  return <PublicCarePageClient slug={slug} />;
}
