import { TodoEntity } from './entities/todo.entity';

export function mapTodoEntity(
  entity: TodoEntity & {
    profile?: { fullName?: string | null } | null;
    assignedProfile?: { fullName?: string | null } | null;
    medicalContact?: { firstName?: string | null; lastName?: string | null } | null;
  },
) {
  const mappedStatus = entity.status === 'done' ? 'completed' : entity.status;
  const medicalContactName = entity.medicalContact
    ? [entity.medicalContact.lastName, entity.medicalContact.firstName].map((value) => value?.trim()).filter(Boolean).join(', ')
    : null;

  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    title: entity.title,
    description: entity.description,
    priority: entity.priority,
    status: mappedStatus,
    assignedToEmail: entity.assignedToEmail,
    assignedToName: entity.assignedToName,
    assignedProfileId: entity.assignedProfileId,
    assignedProfileName: entity.assignedProfile?.fullName ?? null,
    medicalContactId: entity.medicalContactId,
    medicalContactName,
    dueDate: entity.dueDate,
    notifyOnComplete: entity.notifyOnComplete,
    completedAt: entity.completedAt?.toISOString() ?? null,
    createdById: entity.createdById,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
