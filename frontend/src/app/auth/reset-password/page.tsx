import { ResetPasswordPageContent } from '@/components/auth/reset-password-page';
import { readSearchParam } from '@/lib/query';
import type { AuthPageProps } from '@/types/auth';

export default async function ResetPasswordPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const token = readSearchParam(params.token);
  const message = readSearchParam(params.message);

  return <ResetPasswordPageContent token={token} initialMessage={message} />;
}
