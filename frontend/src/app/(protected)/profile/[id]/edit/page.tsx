import { redirect } from 'next/navigation';

type Props = {
  params: Promise<{ id: string }>;
};

export default async function LegacyProfileEditPage({ params }: Props) {
  const { id } = await params;
  redirect(`/profiles/${encodeURIComponent(id)}/edit`);
}
