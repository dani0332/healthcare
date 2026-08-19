export type CaregiverGuideSectionIcon =
  | 'getting-started'
  | 'heart'
  | 'medications'
  | 'health'
  | 'memory'
  | 'mobility'
  | 'nutrition'
  | 'sleep'
  | 'communication'
  | 'wellbeing'
  | 'emergency'
  | 'self-care'
  | 'resources'
  | 'documents';

export type CaregiverGuideSection = {
  id: string;
  title: string;
  description: string;
  icon: CaregiverGuideSectionIcon;
  content: string[];
  proTip: string[];
  kinCareFeature?: 'medications' | 'documents' | 'qr-card' | 'circle';
};

export type CaregiverQuickResource = {
  id: string;
  title: string;
  description: string;
  icon: 'pdf' | 'phone' | 'support' | 'documents';
};

export const caregiverGuideOverviewData = {
  sections: [
    {
      id: 'getting-started',
      title: 'Establish Power of Attorney (POA)',
      description: 'Work with an attorney to establish both a Financial POA and a Healthcare POA (also called a Healthcare Proxy).',
      icon: 'getting-started',
      content: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
      proTip: ['Pro tip: These are two separate documents. Many families get the healthcare one but forget the financial one. You need both.'],
    },
    {
      id: 'daily-care-basics',
      title: 'Create an Advance Healthcare Directive',
      description: 'Help your loved one document their wishes for end-of-life care, resuscitation, and life support in a legally recognized Advance Directive.',
      icon: 'heart',
      content: ['Without this document, medical teams must default to aggressive intervention. It protects you from making these decisions without guidance.'],
      proTip: ['Pro tip: Some states require specific forms for this to be legally valid. Search "[your state] advance directive form" for the official version.'],
    },
    {
      id: 'medications',
      title: 'Medications',
      description: 'How to manage medications safely and effectively.',
      icon: 'medications',
      content: ['Confirm medication names and doses.', 'Set reminders for time-sensitive medication.', 'Report missed doses to the care team.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'health-monitoring',
      title: 'Health Monitoring',
      description: 'Track vitals, symptoms, and know what to watch for.',
      icon: 'health',
      content: ['Record vitals consistently.', 'Watch for sudden changes.', 'Share concerning symptoms early.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'memory-support',
      title: 'Memory & Cognitive Support',
      description: 'Tips for supporting memory, thinking, and daily routines.',
      icon: 'memory',
      content: ['Use simple reminders.', 'Keep routines predictable.', 'Reduce clutter and distractions.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'mobility-safety',
      title: 'Mobility & Safety',
      description: 'Help with movement, prevent falls, and ensure safety.',
      icon: 'mobility',
      content: ['Clear walkways.', 'Check assistive devices.', 'Encourage safe movement.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'nutrition-hydration',
      title: 'Nutrition & Hydration',
      description: 'Healthy eating, special diets, and staying hydrated.',
      icon: 'nutrition',
      content: ['Prepare balanced meals.', 'Track fluid intake.', 'Follow diet instructions from clinicians.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'mobility-safety-repeat',
      title: 'Mobility & Safety',
      description: 'Help with movement, prevent falls, and ensure safety.',
      icon: 'mobility',
      content: ['Check rugs and thresholds.', 'Keep lighting bright.', 'Keep important items within reach.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'nutrition-hydration-repeat',
      title: 'Nutrition & Hydration',
      description: 'Healthy eating, special diets, and staying hydrated.',
      icon: 'nutrition',
      content: ['Offer small meals if appetite is low.', 'Watch for dehydration.', 'Document dietary restrictions.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'sleep-rest',
      title: 'Sleep & Rest',
      description: 'Promote better sleep and manage rest-related challenges.',
      icon: 'sleep',
      content: ['Keep a regular sleep schedule.', 'Limit late caffeine.', 'Track sleep interruptions.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'communication',
      title: 'Communication',
      description: 'How to communicate effectively and with compassion.',
      icon: 'communication',
      content: ['Use calm, clear language.', 'Confirm understanding.', 'Listen without rushing.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'emotional-wellbeing',
      title: 'Emotional Wellbeing',
      description: 'Support emotional health for both your loved one and yourself.',
      icon: 'wellbeing',
      content: ['Notice mood changes.', 'Encourage social connection.', 'Ask for help before burnout.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'emergency-preparedness',
      title: 'Emergency Preparedness',
      description: 'Be ready with plans and important emergency information.',
      icon: 'emergency',
      content: ['Keep emergency numbers available.', 'Know medication allergies.', 'Prepare a hospital go-bag.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'caregiver-self-care',
      title: 'Caregiver Self-Care',
      description: 'Take care of yourself while caring for someone you love.',
      icon: 'self-care',
      content: ['Take regular breaks.', 'Share responsibilities.', 'Protect your own appointments and rest.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
    {
      id: 'resources-references',
      title: 'Resources & References',
      description: 'Helpful resources, tools, and important references.',
      icon: 'resources',
      content: ['Keep trusted links together.', 'Review resources periodically.', 'Use professional guidance for medical decisions.'],
      proTip: ['Without POA, you may be legally barred from managing bank accounts, signing documents, or making healthcare decisions — even in an emergency.'],
    },
  ] satisfies CaregiverGuideSection[],
  medication: {
    name: 'Metfromin',
    dose: '500mg',
  },
  quickResources: [
    { id: 'printable-care-checklist', title: 'Printable Care Checklist', description: 'Download PDF', icon: 'pdf' },
    { id: 'emergency-contacts', title: 'Emergency Contacts', description: 'View & Manage', icon: 'phone' },
    { id: 'local-support-services', title: 'Local Support Services', description: 'Find Help', icon: 'support' },
    { id: 'helpful-documents', title: 'Helpful Documents', description: 'View Library', icon: 'documents' },
  ] satisfies CaregiverQuickResource[],
} as const;
