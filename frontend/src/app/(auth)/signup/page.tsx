import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { fetchCustomerAccess } from '@/lib/customer-access';
import { readSearchParam } from '@/lib/query';
import { normalizeAuthReturnValue } from '@/lib/routes';
import { redirect } from 'next/navigation';
import type { BillingPeriod, SubscriptionPlanKey } from '@/types/subscription';
import type { AuthPageProps } from '@/types/auth';

/**
 * Customer registration. Gated on `customer_registration` the same way sign-in is gated on
 * `customer_sign_in` — see the note in `login/page.tsx`.
 */
export default async function SignupPage({ searchParams }: AuthPageProps) {
  const { registrationEnabled } = await fetchCustomerAccess();

  if (!registrationEnabled) {
    redirect('/');
  }

  const params = await searchParams;
  const message = readSearchParam(params.message);
  const plan = readSearchParam(params.plan);
  const billing = readSearchParam(params.billing);
  const selectedPlan: SubscriptionPlanKey | null = plan === 'solo' || plan === 'duo' || plan === 'family' ? plan : null;
  const selectedBilling: BillingPeriod = billing === 'monthly' ? 'monthly' : 'annual';
  const requestedReturnTo = readSearchParam(params.returnTo);
  // Carried by the accept-invitation screen. The address is fixed to the invited one and
  // the token goes with the registration, which the server refuses for any other address.
  const inviteToken = readSearchParam(params.inviteToken);
  const invitedEmail = readSearchParam(params.email);
  // No implicit redirect to checkout. A new account starts a 14-day trial with no card, so
  // sending it straight to Stripe made the first screen a payment form during the free
  // trial. An explicit `returnTo` is still honoured.
  const nextPath = normalizeAuthReturnValue(requestedReturnTo);

  return (
    <AuthShell variant="signup">
      <AuthForm
        mode="signup"
        initialEmail={invitedEmail}
        initialMessage={message}
        nextPath={nextPath}
        plan={selectedPlan ?? undefined}
        billingPeriod={selectedBilling}
        inviteToken={inviteToken}
      />
    </AuthShell>
  );
}
