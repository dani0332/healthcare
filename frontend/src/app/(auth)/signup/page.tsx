import { AuthForm } from '@/components/auth/auth-form';
import { AuthShell } from '@/components/auth/auth-shell';
import { readSearchParam } from '@/lib/query';
import { getCheckoutHref } from '@/lib/subscription';
import { normalizeAuthReturnValue } from '@/lib/routes';
import { redirect } from 'next/navigation';
import type { BillingPeriod, SubscriptionPlanKey } from '@/types/subscription';
import type { AuthPageProps } from '@/types/auth';

export default async function SignupPage({ searchParams }: AuthPageProps) {
  // const params = await searchParams;
  // const message = readSearchParam(params.message);
  // const plan = readSearchParam(params.plan);
  // const billing = readSearchParam(params.billing);
  // const selectedPlan: SubscriptionPlanKey | null = plan === 'solo' || plan === 'duo' || plan === 'family' ? plan : null;
  // const selectedBilling: BillingPeriod = billing === 'monthly' ? 'monthly' : 'annual';
  // const requestedReturnTo = readSearchParam(params.returnTo);
  // const nextPath = normalizeAuthReturnValue(
  //   requestedReturnTo ?? (selectedPlan ? getCheckoutHref(selectedPlan, selectedBilling) : undefined),
  // );
  //
  // return (
  //   <AuthShell variant="signup">
  //     <AuthForm mode="signup" initialMessage={message} nextPath={nextPath} />
  //   </AuthShell>
  // );

  redirect('/');
}
