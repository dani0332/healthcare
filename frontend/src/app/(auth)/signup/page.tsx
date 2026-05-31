import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { readSearchParam } from '@/lib/query';
import type { AuthPageProps } from '@/types/auth';

export default async function SignupPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const message = readSearchParam(params.message);

  return (
    <AuthShell variant="signup">
      <AuthForm mode="signup" initialMessage={message} />
    </AuthShell>
  );
}
