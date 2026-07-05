import { redirect } from 'next/navigation';
import { authRoutes, buildInternalUrl } from '@/lib/routes';
import { readSearchParam } from '@/lib/query';
import type { AuthPageProps } from '@/types/auth';

export default async function ResetPasswordPage({ searchParams }: AuthPageProps) {
  const params = await searchParams;

  redirect(
    buildInternalUrl(authRoutes.userResetPassword, {
      token: readSearchParam(params.token),
      message: readSearchParam(params.message),
      portal: readSearchParam(params.portal),
    }),
  );
}
