import { AdminUsersPageClient } from '@/components/admin/admin-users-page';

type Props = {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export default async function AdminUsersPage({ searchParams }: Props) {
  const params = await searchParams;
  return <AdminUsersPageClient initialFilter={typeof params.filter === 'string' ? params.filter : ''} />;
}
