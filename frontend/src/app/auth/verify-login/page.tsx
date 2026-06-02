import { AuthShell } from '@/components/auth/auth-shell';
import { VerifyLoginPanel } from '@/components/auth/verify-login-panel';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnTarget } from '@/lib/routes';
import type { AuthPageProps } from '@/types/auth';

export default async function VerifyLoginPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const message = readSearchParam(params.message);
  const nextPath = normalizeAuthReturnTarget(readSearchParam(params.returnTo) ?? readSearchParam(params.next));

  return (
    <AuthShell variant="verify">
      <VerifyLoginPanel initialMessage={message} nextPath={nextPath} />
    </AuthShell>
  );
}
