export type LockedCheckinHistoryItem = {
  date: string;
  time: string;
  mood: string;
  medication: string;
  appetite: string;
  sleep: string;
  notes: string;
};

export const lockedCheckinHistory: LockedCheckinHistoryItem[] = [
  { date: 'Today', time: '8:30 AM', mood: 'Good', medication: 'Yes', appetite: 'Good', sleep: 'Good', notes: 'Had a nice walk in the morning.' },
  { date: 'Today', time: '8:30 AM', mood: 'Okay', medication: 'Yes', appetite: 'Fair', sleep: 'Fair', notes: 'Slight fatigue in the afternoon.' },
  { date: 'Today', time: '8:30 AM', mood: 'Great', medication: 'Yes', appetite: 'Excellent', sleep: 'Good', notes: 'More energy today.' },
  { date: 'Today', time: '8:30 AM', mood: 'Okay', medication: 'No', appetite: 'Fair', sleep: 'Fair', notes: 'Skipped morning medication.' },
  { date: 'Today', time: '8:30 AM', mood: 'Bad', medication: 'Yes', appetite: 'Poor', sleep: 'Poor', notes: 'Not feeling well in the morning.' },
];
