import { redirect } from 'next/navigation';
import { authRoutes } from '@/lib/routes';

export default function AdminSignupPage() {
  redirect(authRoutes.adminLogin);
}
