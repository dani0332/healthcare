import { redirect } from 'next/navigation';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function serializeSearchParams(params: Record<string, string | string[] | undefined>) {
  const search = new URLSearchParams();

  for (const [key, value] of Object.entries(params)) {
    if (Array.isArray(value)) {
      for (const item of value) {
        search.append(key, item);
      }
    } else if (value) {
      search.set(key, value);
    }
  }

  const serialized = search.toString();
  return serialized ? `?${serialized}` : '';
}

export default async function LegacyProfileDetailPage({ params, searchParams }: Props) {
  const { id } = await params;
  const query = await searchParams;
  redirect(`/profiles/${encodeURIComponent(id)}${serializeSearchParams(query)}`);
}
