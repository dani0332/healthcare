import { redirect } from 'next/navigation';
import { buildInternalUrl } from '@/lib/routes';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function LegacyAdminUsersPage({ searchParams }: Props) {
  const params = await searchParams;
  const filter = typeof params.filter === 'string' ? params.filter : undefined;

  redirect(buildInternalUrl('/admin/dashboard/users', { filter }));
}
