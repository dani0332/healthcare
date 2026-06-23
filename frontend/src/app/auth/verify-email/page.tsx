import { AuthShell } from '@/components/auth/auth-shell';
import { VerifyEmailPanel } from '@/components/auth/verify-email-panel';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnValue } from '@/lib/routes';
import type { AuthPageProps } from '@/types/auth';

export default async function VerifyEmailPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const code = readSearchParam(params.code);
  const token = readSearchParam(params.token);
  const message = readSearchParam(params.message);
  const nextPath = normalizeAuthReturnValue(readSearchParam(params.returnTo));

  return (
    <AuthShell variant="verify">
      <VerifyEmailPanel code={code} token={token} initialMessage={message} nextPath={nextPath} />
    </AuthShell>
  );
}
