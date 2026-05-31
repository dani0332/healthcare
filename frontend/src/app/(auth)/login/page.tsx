import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnTarget } from '@/lib/routes';
import type { AuthPageProps } from '@/types/auth';

export default async function LoginPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const message = readSearchParam(params.message);
  const nextPath = normalizeAuthReturnTarget(readSearchParam(params.returnTo) ?? readSearchParam(params.next));

  return (
    <AuthShell variant="login">
      <AuthForm mode="login" initialMessage={message} nextPath={nextPath} />
    </AuthShell>
  );
}
