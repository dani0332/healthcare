import { SearchPageClient } from '@/components/search/search-page-client';

type Props = {
  searchParams: Promise<{ q?: string }>;
};

export default async function SearchPage({ searchParams }: Props) {
  const { q } = await searchParams;

  return (
    <main className="min-h-screen bg-white px-4 py-7 sm:px-6 sm:py-8 lg:px-8">
      <SearchPageClient initialQuery={q ?? ''} />
    </main>
  );
}
