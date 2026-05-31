import { AuthShell } from '@/components/auth/auth-shell';
import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import type { ResetPasswordFormProps } from '@/types/auth';

export function ResetPasswordPageContent({ token, initialMessage }: ResetPasswordFormProps) {
  return (
    <AuthShell variant="reset">
      <ResetPasswordForm token={token} initialMessage={initialMessage} />
    </AuthShell>
  );
}
