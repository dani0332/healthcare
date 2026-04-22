export type ContactCategory = 'medical' | 'care_circle' | 'legal' | 'general'

export const CATEGORY_LABELS: Record<ContactCategory, string> = {
  medical: 'Medical',
  care_circle: 'Care Circle',
  legal: 'Legal',
  general: 'General',
}

export const CATEGORY_COLORS: Record<ContactCategory, { bg: string; text: string; border: string }> = {
  medical: { bg: '#EBF4EE', text: '#2d5c3d', border: '#7BAE8A' },
  care_circle: { bg: '#F0EEF8', text: '#4a3d7a', border: '#A89CC8' },
  legal: { bg: '#FDF0E8', text: '#8b4a24', border: '#F2A97E' },
  general: { bg: '#F3EEE8', text: '#5C6D5F', border: '#E8E0D8' },
}
