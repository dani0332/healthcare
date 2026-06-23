import { redirect } from 'next/navigation';
import { buildInternalUrl } from '@/lib/routes';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function LegacyAdminAuditPage({ searchParams }: Props) {
  const params = await searchParams;
  redirect(buildInternalUrl('/admin/dashboard/audit', {
    page: typeof params.page === 'string' ? params.page : undefined,
    filterEmail: typeof params.filterEmail === 'string' ? params.filterEmail : undefined,
    action: typeof params.action === 'string' ? params.action : undefined,
  }));
}
