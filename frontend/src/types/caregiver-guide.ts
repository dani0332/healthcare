export type CaregiverGuideFeature = 'medications' | 'documents' | 'qr-card' | 'circle';

export type CaregiverGuideChecklistItem = {
  id: string;
  title: string;
  explanation: string;
  whyItMatters: string;
  proTip?: string;
  kinCareFeature?: CaregiverGuideFeature;
};

export type CaregiverGuideChecklistCategory = {
  id: string;
  title: string;
  description: string;
  icon: string;
  items: CaregiverGuideChecklistItem[];
};

export type CaregiverGuideResourceCategory = 'government' | 'eldercare' | 'legal_financial' | 'policy';

export type CaregiverGuideResource = {
  id: string;
  name: string;
  description: string;
  whenToUse: string;
  url: string;
  category: CaregiverGuideResourceCategory;
};

export type CaregiverGuideContentResponse = {
  checklistCategories: CaregiverGuideChecklistCategory[];
  resources: CaregiverGuideResource[];
  resourceCategoryLabels: Record<CaregiverGuideResourceCategory, string>;
  totalItems: number;
};

export type CaregiverGuideProgressResponse = {
  completedItems: string[];
};
