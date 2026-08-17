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
  | 'resources';

export type CaregiverGuideSection = {
  id: string;
  title: string;
  description: string;
  icon: CaregiverGuideSectionIcon;
  content: string[];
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
    },
    {
      id: 'daily-care-basics',
      title: 'Daily Care Basics',
      description: 'Understand daily routines and essential caregiving tasks.',
      icon: 'heart',
      content: ['Review morning and evening routines.', 'Track changes in appetite, sleep, and mood.', 'Keep notes for the care team.'],
    },
    {
      id: 'medications',
      title: 'Medications',
      description: 'How to manage medications safely and effectively.',
      icon: 'medications',
      content: ['Confirm medication names and doses.', 'Set reminders for time-sensitive medication.', 'Report missed doses to the care team.'],
    },
    {
      id: 'health-monitoring',
      title: 'Health Monitoring',
      description: 'Track vitals, symptoms, and know what to watch for.',
      icon: 'health',
      content: ['Record vitals consistently.', 'Watch for sudden changes.', 'Share concerning symptoms early.'],
    },
    {
      id: 'memory-support',
      title: 'Memory & Cognitive Support',
      description: 'Tips for supporting memory, thinking, and daily routines.',
      icon: 'memory',
      content: ['Use simple reminders.', 'Keep routines predictable.', 'Reduce clutter and distractions.'],
    },
    {
      id: 'mobility-safety',
      title: 'Mobility & Safety',
      description: 'Help with movement, prevent falls, and ensure safety.',
      icon: 'mobility',
      content: ['Clear walkways.', 'Check assistive devices.', 'Encourage safe movement.'],
    },
    {
      id: 'nutrition-hydration',
      title: 'Nutrition & Hydration',
      description: 'Healthy eating, special diets, and staying hydrated.',
      icon: 'nutrition',
      content: ['Prepare balanced meals.', 'Track fluid intake.', 'Follow diet instructions from clinicians.'],
    },
    {
      id: 'mobility-safety-repeat',
      title: 'Mobility & Safety',
      description: 'Help with movement, prevent falls, and ensure safety.',
      icon: 'mobility',
      content: ['Check rugs and thresholds.', 'Keep lighting bright.', 'Keep important items within reach.'],
    },
    {
      id: 'nutrition-hydration-repeat',
      title: 'Nutrition & Hydration',
      description: 'Healthy eating, special diets, and staying hydrated.',
      icon: 'nutrition',
      content: ['Offer small meals if appetite is low.', 'Watch for dehydration.', 'Document dietary restrictions.'],
    },
    {
      id: 'sleep-rest',
      title: 'Sleep & Rest',
      description: 'Promote better sleep and manage rest-related challenges.',
      icon: 'sleep',
      content: ['Keep a regular sleep schedule.', 'Limit late caffeine.', 'Track sleep interruptions.'],
    },
    {
      id: 'communication',
      title: 'Communication',
      description: 'How to communicate effectively and with compassion.',
      icon: 'communication',
      content: ['Use calm, clear language.', 'Confirm understanding.', 'Listen without rushing.'],
    },
    {
      id: 'emotional-wellbeing',
      title: 'Emotional Wellbeing',
      description: 'Support emotional health for both your loved one and yourself.',
      icon: 'wellbeing',
      content: ['Notice mood changes.', 'Encourage social connection.', 'Ask for help before burnout.'],
    },
    {
      id: 'emergency-preparedness',
      title: 'Emergency Preparedness',
      description: 'Be ready with plans and important emergency information.',
      icon: 'emergency',
      content: ['Keep emergency numbers available.', 'Know medication allergies.', 'Prepare a hospital go-bag.'],
    },
    {
      id: 'caregiver-self-care',
      title: 'Caregiver Self-Care',
      description: 'Take care of yourself while caring for someone you love.',
      icon: 'self-care',
      content: ['Take regular breaks.', 'Share responsibilities.', 'Protect your own appointments and rest.'],
    },
    {
      id: 'resources-references',
      title: 'Resources & References',
      description: 'Helpful resources, tools, and important references.',
      icon: 'resources',
      content: ['Keep trusted links together.', 'Review resources periodically.', 'Use professional guidance for medical decisions.'],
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
