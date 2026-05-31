import { redirect } from 'next/navigation';
import { authRoutes } from '@/lib/routes';

export default function AdminSignupPage() {
  redirect(`${authRoutes.adminLogin}?message=${encodeURIComponent('Admin accounts are provisioned by the platform team.')}`);
}
