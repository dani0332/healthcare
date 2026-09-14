import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnValue } from '@/lib/routes';
import { redirect } from 'next/navigation';
import type { AuthPageProps } from '@/types/auth';

export default async function LoginPage({ searchParams }: AuthPageProps) {
  // const params = await searchParams;
  // const timedOut = readSearchParam(params.timeout) === '1';
  // const message = timedOut
  //   ? 'Session ended after 15 minutes of inactivity.'
  //   : readSearchParam(params.message);
  // const nextPath = normalizeAuthReturnValue(readSearchParam(params.returnTo) ?? readSearchParam(params.next));
  //
  // return (
  //   <AuthShell variant="login">
  //     <AuthForm mode="login" initialMessage={message} nextPath={nextPath} />
  //   </AuthShell>
  // );
  redirect('/');
}
