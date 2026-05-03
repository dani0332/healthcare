import { OnboardingLayout } from '@/components/onboarding/onboarding-layout'
import { OnboardingModeStepForm } from '@/components/onboarding/mode-step-form'

export default function OnboardingModePage() {
  return (
    <OnboardingLayout
      step={1}
      totalSteps={5}
      title="Who are you setting up KinCare for?"
      description="You can always add more profiles later."
      primaryLabel="Continue"
      primaryFormId="onboarding-mode-form"
      backHref="/onboarding/concern"
    >
      <OnboardingModeStepForm />
    </OnboardingLayout>
  )
}
