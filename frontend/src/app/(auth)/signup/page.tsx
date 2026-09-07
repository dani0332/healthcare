import { redirect } from 'next/navigation';
import type { AuthPageProps } from '@/types/auth';

export default async function SignupPage({ searchParams }: AuthPageProps) {
  redirect('/');
}
