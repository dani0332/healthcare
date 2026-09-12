import type { LockedDocumentStatus } from './locked-documents-data';
const styles: Record<LockedDocumentStatus, string> = { Normal: 'bg-[#EAF6EE] text-[#07843A]', Active: 'bg-[#EAF6EE] text-[#07843A]', Upcoming: 'bg-[#FFF0E1] text-[#F56B00]', Completed: 'bg-[#E6F0FF] text-[#1267D6]' };
export function DocumentStatusBadge({ status }: { status: LockedDocumentStatus }) { return <span className={`inline-flex rounded-md px-3 py-2 text-xs font-medium ${styles[status]}`}>{status}</span>; }
