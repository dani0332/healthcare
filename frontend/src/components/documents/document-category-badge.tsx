import type { LockedDocumentCategory } from './locked-documents-data';

const styles: Record<LockedDocumentCategory, string> = { 'Lab Results': 'bg-[#EEE7FF] text-[#4E22D8]', Prescription: 'bg-[#E9F7EC] text-[#087D34]', Imaging: 'bg-[#FFF0E1] text-[#F56B00]', Appointment: 'bg-[#EEE7FF] text-[#4E22D8]', Other: 'bg-[#F0F0F0] text-[#666]' };
export function DocumentCategoryBadge({ category }: { category: LockedDocumentCategory }) { return <span className={`inline-flex rounded-md px-3 py-2 text-xs font-medium ${styles[category]}`}>{category}</span>; }
