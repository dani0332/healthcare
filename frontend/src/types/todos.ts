export type TodoPriority = 'low' | 'medium' | 'high';
export type TodoStatus = 'pending' | 'in_progress' | 'completed' | 'cancelled';

export type Todo = {
  id: string;
  profileId: string;
  profileName: string | null;
  title: string;
  description: string | null;
  priority: TodoPriority;
  status: TodoStatus;
  assignedToEmail: string | null;
  assignedToName: string | null;
  assignedProfileId: string | null;
  assignedProfileName: string | null;
  medicalContactId: string | null;
  medicalContactName: string | null;
  dueDate: string | null;
  notifyOnComplete: boolean;
  completedAt: string | null;
  createdById: string | null;
  createdAt: string;
  updatedAt: string;
};

export type TodoCreateInput = {
  profileId: string;
  title: string;
  description?: string;
  priority?: TodoPriority;
  status?: TodoStatus;
  assignedToEmail?: string;
  assignedToName?: string;
  assignedProfileId?: string | null;
  medicalContactId?: string | null;
  dueDate?: string;
  notifyOnComplete?: boolean;
};

export type TodoUpdateInput = Partial<TodoCreateInput>;

export type TodoQuery = {
  profileId?: string;
  status?: TodoStatus;
  priority?: TodoPriority;
  overdueOnly?: boolean;
};

export type TodoOverdueCountQuery = {
  profileId?: string;
};

export type TodoOverdueCountResponse = {
  count: number;
};
