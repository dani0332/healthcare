import { redirect } from 'next/navigation';
import { adminRoutes } from '@/lib/routes';

/** Kept so existing bookmarks and emailed links still land on the console. */
export default function LegacyAdminLoginPage() {
  redirect(adminRoutes.login);
}
