import { readSearchParam } from '@/lib/query';
import type { AuthPageProps } from '@/types/auth';
import { AcceptInvitePageClient } from '@/components/circle/accept-invite-page-client';

export default async function AcceptInvitePage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const token = (readSearchParam(params.token) ?? '').trim();
  const accepted = readSearchParam(params.accepted) === '1';

  return <AcceptInvitePageClient token={token} accepted={accepted} />;
}
