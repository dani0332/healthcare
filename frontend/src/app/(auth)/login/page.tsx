import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { fetchCustomerAccess } from '@/lib/customer-access';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnValue } from '@/lib/routes';
import { redirect } from 'next/navigation';
import type { AuthPageProps } from '@/types/auth';

/**
 * Customer sign-in.
 *
 * Whether this page exists is platform configuration. During the pre-launch phase the
 * `customer_sign_in` flag is off in production and visitors are sent to the marketing site
 * and its waitlist; staging keeps it on so the app stays testable. The API refuses sign-in
 * on the same flag, so this redirect is only about not showing a form that cannot succeed.
 */
export default async function LoginPage({ searchParams }: AuthPageProps) {
  const { signInEnabled } = await fetchCustomerAccess();

  if (!signInEnabled) {
    redirect('/');
  }

  const params = await searchParams;
  const timedOut = readSearchParam(params.timeout) === '1';
  const message = timedOut
    ? 'Session ended after 15 minutes of inactivity.'
    : readSearchParam(params.message);
  const nextPath = normalizeAuthReturnValue(readSearchParam(params.returnTo) ?? readSearchParam(params.next));

  return (
    <AuthShell variant="login">
      <AuthForm mode="login" initialMessage={message} nextPath={nextPath} />
    </AuthShell>
  );
}
