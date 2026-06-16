import { SearchPageClient } from '@/components/search/search-page-client';

type Props = {
  searchParams: Promise<{ q?: string }>;
};

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await searchParams;

  return (
    <main className="min-h-screen bg-[#F3EEE8] px-4 py-8">
      <SearchPageClient initialQuery={q ?? ''} />
    </main>
  );
}
