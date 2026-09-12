export type LockedDocumentCategory = 'Lab Results' | 'Prescription' | 'Imaging' | 'Appointment' | 'Other';
export type LockedDocumentStatus = 'Normal' | 'Active' | 'Upcoming' | 'Completed';

export type LockedDocument = {
  id: string; name: string; category: LockedDocumentCategory; date: string; provider: string; type: string; status: LockedDocumentStatus; file: 'pdf' | 'doc' | 'image' | 'calendar';
};

export const lockedDocuments: LockedDocument[] = [
  { id: 'lab-may', name: 'Lab Report - May 2026', category: 'Lab Results', date: 'May 17, 2026\n10:30 AM', provider: 'Dr. Michael Brown', type: 'Report', status: 'Normal', file: 'pdf' },
  { id: 'prescription-may', name: 'Prescription - May 2026', category: 'Prescription', date: 'May 17, 2026\n9:15 AM', provider: 'Dr. Michael Brown', type: 'Prescription', status: 'Active', file: 'doc' },
  { id: 'chest-xray', name: 'Chest X-Ray', category: 'Imaging', date: 'May 10, 2026\n10:30 AM', provider: 'City Hospital', type: 'Image', status: 'Normal', file: 'image' },
  { id: 'mri-report', name: 'MRI Report', category: 'Lab Results', date: 'Apr 20, 2026\n10:30 AM', provider: 'Dr. Michael Brown', type: 'Report', status: 'Normal', file: 'pdf' },
  { id: 'insurance-card', name: 'Insurance Card', category: 'Other', date: 'May 17, 2026\n10:30 AM', provider: 'Alex Anderson', type: 'Document', status: 'Active', file: 'doc' },
  { id: 'cardiology-followup', name: 'Cardiology Follow-up', category: 'Appointment', date: 'May 17, 2026\n10:30 AM', provider: 'Heart Clinic', type: 'Report', status: 'Upcoming', file: 'calendar' },
  { id: 'ecg-report', name: 'ECG Report', category: 'Lab Results', date: 'May 17, 2026\n10:30 AM', provider: 'City Hospital', type: 'Report', status: 'Normal', file: 'image' },
  { id: 'advance-directive', name: 'Advance Directive', category: 'Other', date: 'May 17, 2026\n10:30 AM', provider: 'Alex Anderson', type: 'Document', status: 'Active', file: 'doc' },
  { id: 'vaccination-record', name: 'Vaccination Record', category: 'Other', date: 'May 17, 2026\n10:30 AM', provider: 'Alex Anderson', type: 'Document', status: 'Active', file: 'pdf' },
  { id: 'neurology-report', name: 'Neurology Report', category: 'Other', date: 'May 17, 2026\n10:30 AM', provider: 'Wellness Center', type: 'Report', status: 'Completed', file: 'image' },
];

export const lockedDocumentCategories: { category: LockedDocumentCategory; count: number }[] = [
  { category: 'Lab Results', count: 6 }, { category: 'Prescription', count: 5 }, { category: 'Imaging', count: 3 }, { category: 'Appointment', count: 2 }, { category: 'Other', count: 4 },
];
