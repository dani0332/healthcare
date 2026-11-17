import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { fetchCustomerAccess } from '@/lib/customer-access';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnValue } from '@/lib/routes';
import { redirect } from 'next/navigation';
import type { Metadata } from 'next';
import type { AuthPageProps } from '@/types/auth';

/**
 * The tab title and the search snippet for this page specifically.
 *
 * Every page inherited the site default, "Welluna · Care Coordinated", so a reader with
 * several tabs open could not tell which one was the sign-in page, and the snippet in a
 * search result said nothing about signing in.
 */
export const metadata: Metadata = {
  // Absolute, so the root template's " · Welluna" is not appended on top of the pipe.
  title: { absolute: 'Sign in | Welluna' },
  description: "Sign in to Welluna to see your family's care information in one place.",
};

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
  // Filled in by the accept-invitation screen, so somebody arriving from an invitation does
  // not have to remember which of their addresses it was sent to.
  const initialEmail = readSearchParam(params.email);

  return (
    <AuthShell variant="login">
      <AuthForm mode="login" initialEmail={initialEmail} initialMessage={message} nextPath={nextPath} />
    </AuthShell>
  );
}
