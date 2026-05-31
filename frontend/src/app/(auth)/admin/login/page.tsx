import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnTarget } from '@/lib/routes';
import type { AuthPageProps } from '@/types/auth';

export default async function AdminLoginPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const email = readSearchParam(params.email);
  const message = readSearchParam(params.message);
  const nextPath = normalizeAuthReturnTarget(readSearchParam(params.returnTo) ?? readSearchParam(params.next));

  return (
    <AuthShell variant="admin">
      <AuthForm mode="admin" initialEmail={email} initialMessage={message} nextPath={nextPath} />
    </AuthShell>
  );
}
