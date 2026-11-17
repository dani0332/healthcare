import { AuthShell } from '@/components/auth/auth-shell';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { readSearchParam } from '@/lib/query';
import type { AuthPageProps } from '@/types/auth';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: { absolute: 'Reset your password | Welluna' },
  description: "Forgot your Welluna password? Enter your email and we'll send you a link to reset it.",
};

export default async function ForgotPasswordPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;
  const email = readSearchParam(params.email);
  const message = readSearchParam(params.message);
  const portal = readSearchParam(params.portal) === 'admin' ? 'admin' : 'user';

  return (
    <AuthShell variant="forgot">
      <ForgotPasswordForm initialEmail={email} initialMessage={message} portal={portal} />
    </AuthShell>
  );
}
