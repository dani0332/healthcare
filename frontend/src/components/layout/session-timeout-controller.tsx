'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { useLogoutMutation } from '@/store/api/authApi';
import { useAppSelector } from '@/store/hooks';
import { selectAuthStatus, selectIsAuthenticated } from '@/store/slices/authSlice';
import { useIdleTimeout } from '@/hooks/use-idle-timeout';
import { authRoutes } from '@/lib/routes';

export function SessionTimeoutController() {
  const router = useRouter();
  const isAuthenticated = useAppSelector(selectIsAuthenticated);
  const authStatus = useAppSelector(selectAuthStatus);
  const [logout] = useLogoutMutation();

  useIdleTimeout({
    enabled: isAuthenticated && authStatus !== 'loading',
    onTimeout: async () => {
      try {
        await logout().unwrap();
      } catch {
        // Session may already be gone.
      } finally {
        toast.warning('You were signed out after 30 minutes of inactivity.');
        router.replace(authRoutes.userLogin);
      }
    },
  });

  return null;
}
