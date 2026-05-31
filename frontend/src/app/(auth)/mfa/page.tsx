import { AuthShell } from '@/components/auth/auth-shell';
import { MfaSetupPanel } from '@/components/auth/mfa-setup-panel';
import { readSearchParam } from '@/lib/query';
import type { AuthPageProps } from '@/types/auth';

export default async function MfaPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const message = readSearchParam(params.message);

  return (
    <AuthShell variant="mfa">
      <MfaSetupPanel initialMessage={message} />
    </AuthShell>
  );
}
