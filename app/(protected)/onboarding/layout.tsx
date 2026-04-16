import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'

type Props = {
  children: React.ReactNode
}

export default async function OnboardingRouteLayout({ children }: Props) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const onboardingCompleted =
    (user.user_metadata as Record<string, unknown> | undefined)?.onboarding_completed

  if (onboardingCompleted === true) {
    redirect('/dashboard')
  }

  return children
}
