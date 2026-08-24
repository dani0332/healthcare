export type LockedCheckinHistoryItem = {
  date: string;
  time: string;
  mood: string;
  medication: string;
  appetite: string;
  sleep: string;
  notes: string;
};

export const lockedCheckinSummary = [
  { label: 'Last Check-in', value: 'Yesterday, 8:45 AM', detail: 'by Mary Anderson', icon: 'calendar' },
  { label: 'Medication Today', value: 'Given', detail: '2 Medications', icon: 'pill' },
  { label: 'Last Check-in', value: 'Recorded', detail: 'by Mary Anderson', icon: 'vitals' },
  { label: 'Care Status', value: 'On Track', detail: 'Keep up the great care!', icon: 'people' },
] as const;

export const lockedCheckinHistory: LockedCheckinHistoryItem[] = [
  { date: 'Today', time: '8:30 AM', mood: 'Good', medication: 'Yes', appetite: 'Good', sleep: 'Good', notes: 'Had a nice walk in the morning.' },
  { date: 'Today', time: '8:30 AM', mood: 'Okay', medication: 'Yes', appetite: 'Fair', sleep: 'Fair', notes: 'Slight fatigue in the afternoon.' },
  { date: 'Today', time: '8:30 AM', mood: 'Great', medication: 'Yes', appetite: 'Excellent', sleep: 'Good', notes: 'More energy today.' },
  { date: 'Today', time: '8:30 AM', mood: 'Okay', medication: 'No', appetite: 'Fair', sleep: 'Fair', notes: 'Skipped morning medication.' },
  { date: 'Today', time: '8:30 AM', mood: 'Bad', medication: 'Yes', appetite: 'Poor', sleep: 'Poor', notes: 'Not feeling well in the morning.' },
];
