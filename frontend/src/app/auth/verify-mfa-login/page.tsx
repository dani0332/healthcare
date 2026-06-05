import { AuthShell } from '@/components/auth/auth-shell';
import { VerifyLoginMfaPanel } from '@/components/auth/verify-login-mfa-panel';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnTarget } from '@/lib/routes';
import type { AuthPageProps } from '@/types/auth';

export default async function VerifyMfaLoginPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const message = readSearchParam(params.message);
  const nextPath = normalizeAuthReturnTarget(readSearchParam(params.returnTo) ?? readSearchParam(params.next));

  return (
    <AuthShell variant="verify">
      <VerifyLoginMfaPanel initialMessage={message} nextPath={nextPath} />
    </AuthShell>
  );
}
