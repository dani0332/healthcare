import { TodoEntity } from './entities/todo.entity';

export function mapTodoEntity(entity: TodoEntity & { profile?: { fullName?: string | null } | null }) {
  return {
    id: entity.id,
    profileId: entity.profileId,
    profileName: entity.profile?.fullName ?? null,
    title: entity.title,
    description: entity.description,
    priority: entity.priority,
    status: entity.status,
    assignedToEmail: entity.assignedToEmail,
    assignedToName: entity.assignedToName,
    dueDate: entity.dueDate,
    notifyOnComplete: entity.notifyOnComplete,
    createdById: entity.createdById,
    createdAt: entity.createdAt.toISOString(),
    updatedAt: entity.updatedAt.toISOString(),
  };
}
