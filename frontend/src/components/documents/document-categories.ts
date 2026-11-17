import type { DocumentCategory } from '@/types/documents';

/**
 * How each stored category reads on screen.
 *
 * One map, because the page's filter, the upload form, and the edit dialog all need the
 * same labels — and three copies of this list is how a category ends up named two
 * different things in one interface.
 */
export const DOCUMENT_CATEGORY_LABELS: Record<DocumentCategory, string> = {
  general: 'General',
  insurance: 'Insurance',
  prescription: 'Prescriptions',
  legal: 'Legal',
  'advanced-directive': 'Advanced Directive',
  dnr: 'Do-Not-Resuscitate (DNR)',
  'healthcare-poa': 'Healthcare Power of Attorney (POA)',
  'polst-molst': 'Orders for Life-Sustaining Treatment (POLST/MOLST)',
  'medical-record': 'Medical Records',
  'glasses-rx': 'Glasses Rx',
  other: 'Other',
};

export function documentCategoryLabel(category: DocumentCategory) {
  return DOCUMENT_CATEGORY_LABELS[category] ?? 'Other';
}
