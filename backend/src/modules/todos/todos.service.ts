import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { AuditLogEntity } from '../audit/entities/audit-log.entity';
import { ContactEntity } from '../contacts/entities/contact.entity';
import { ProfilesService } from '../profiles/profiles.service';
import { ContactCategory, TodoPriority, TodoStatus } from '../shared/enums/domain.enums';
import { CreateTodoDto } from './dto/create-todo.dto';
import { ListTodosQueryDto } from './dto/list-todos-query.dto';
import { OverdueCountQueryDto } from './dto/overdue-count-query.dto';
import { UpdateTodoDto } from './dto/update-todo.dto';
import { TodoEntity } from './entities/todo.entity';
import { mapTodoEntity } from './todos.mapper';

type TodoAuditContext = {
  userId: string;
  userEmail: string;
  userFullName: string | null;
  ipAddress: string | null | undefined;
  userAgent: string | null | undefined;
};

function normalizeText(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function normalizeDate(value: string | undefined | null) {
  const trimmed = value?.trim();
  return trimmed && trimmed.length > 0 ? trimmed : null;
}

function startOfToday() {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  return date.toISOString().slice(0, 10);
}

function normalizeTodoStatus(status: TodoStatus | undefined | null) {
  if (!status) {
    return undefined;
  }

  if (status === TodoStatus.DONE) {
    return TodoStatus.COMPLETED;
  }

  return status;
}

function isClosedStatus(status: TodoStatus) {
  return [TodoStatus.COMPLETED, TodoStatus.CANCELED, TodoStatus.DONE].includes(status);
}

@Injectable()
export class TodosService {
  constructor(
    @InjectRepository(TodoEntity)
    private readonly todoRepository: Repository<TodoEntity>,
    @InjectRepository(AuditLogEntity)
    private readonly auditLogRepository: Repository<AuditLogEntity>,
    @InjectRepository(ContactEntity)
    private readonly contactRepository: Repository<ContactEntity>,
    private readonly profilesService: ProfilesService,
  ) {}

  async listTodos(ownerId: string, query: ListTodosQueryDto, context: TodoAuditContext) {
    const accessibleProfile = query.profileId
      ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'todos.view')
      : null;

    const builder = this.todoRepository
      .createQueryBuilder('todo')
      .leftJoinAndSelect('todo.profile', 'profile')
      .leftJoinAndSelect('todo.assignedProfile', 'assignedProfile')
      .leftJoinAndSelect('todo.medicalContact', 'medicalContact')
      .where(
        accessibleProfile ? '(todo.profileId = :profileId OR todo.assignedProfileId = :profileId)' : 'profile.ownerId = :ownerId',
        accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId },
      )
      .andWhere('todo.deletedAt IS NULL');

    const normalizedStatus = normalizeTodoStatus(query.status);
    if (normalizedStatus) {
      if (normalizedStatus === TodoStatus.COMPLETED) {
        builder.andWhere('todo.status IN (:...closedStatuses)', {
          closedStatuses: [TodoStatus.COMPLETED, TodoStatus.DONE],
        });
      } else {
        builder.andWhere('todo.status = :status', { status: normalizedStatus });
      }
    }

    if (query.priority) {
      builder.andWhere('todo.priority = :priority', { priority: query.priority });
    }

    if (query.overdueOnly) {
      builder
        .andWhere('todo.dueDate IS NOT NULL')
        .andWhere('todo.dueDate < :today', { today: startOfToday() })
        .andWhere('todo.status NOT IN (:...closedStatuses)', {
          closedStatuses: [TodoStatus.COMPLETED, TodoStatus.CANCELED, TodoStatus.DONE],
        });
    }

    const todos = await builder
      .orderBy(
        `CASE
          WHEN todo.status = '${TodoStatus.PENDING}' THEN 0
          WHEN todo.status = '${TodoStatus.IN_PROGRESS}' THEN 1
          WHEN todo.status = '${TodoStatus.COMPLETED}' THEN 2
          WHEN todo.status = '${TodoStatus.DONE}' THEN 2
          ELSE 3
        END`,
        'ASC',
      )
      .addOrderBy(
        `CASE
          WHEN todo.priority = '${TodoPriority.URGENT}' THEN 0
          WHEN todo.priority = '${TodoPriority.HIGH}' THEN 1
          WHEN todo.priority = '${TodoPriority.MEDIUM}' THEN 2
          ELSE 3
        END`,
        'ASC',
      )
      .addOrderBy('todo.dueDate', 'ASC', 'NULLS LAST')
      .addOrderBy('todo.createdAt', 'DESC')
      .getMany();

    await this.logAudit(context, {
      action: 'list_todos',
      resourceType: 'todo',
      profileId: query.profileId ?? null,
      metadata: {
        count: todos.length,
        status: query.status ?? 'all',
        priority: query.priority ?? 'all',
        overdueOnly: query.overdueOnly ?? false,
      },
    });

    return todos.map((todo) => mapTodoEntity(todo));
  }

  async getTodo(ownerId: string, todoId: string, context: TodoAuditContext) {
    const todo = await this.requireAccessibleTodo(ownerId, todoId);

    await this.logAudit(context, {
      action: 'view_todo',
      resourceType: 'todo',
      resourceId: todo.id,
      profileId: todo.profileId,
    });

    return mapTodoEntity(todo);
  }

  async createTodo(ownerId: string, dto: CreateTodoDto, context: TodoAuditContext) {
    await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'todos.add');
    const assignedProfile = dto.assignedProfileId
      ? await this.profilesService.requireProfilePermission(ownerId, dto.assignedProfileId, 'todos.view')
      : null;
    const medicalContact = dto.medicalContactId
      ? await this.requireMedicalContact(ownerId, dto.medicalContactId)
      : null;
    const title = dto.title.trim();
    if (!title) {
      throw new BadRequestException('Please enter a task title.');
    }

    if (dto.assignedToEmail && !dto.assignedToName) {
      throw new BadRequestException('Assigned tasks should include a name.');
    }

    const todo = this.todoRepository.create({
      profileId: dto.profileId,
      title,
      description: normalizeText(dto.description),
      priority: dto.priority ?? TodoPriority.MEDIUM,
      status: normalizeTodoStatus(dto.status) ?? TodoStatus.PENDING,
      assignedToEmail: normalizeText(dto.assignedToEmail),
      assignedToName: normalizeText(dto.assignedToName),
      assignedProfileId: assignedProfile?.id ?? null,
      medicalContactId: medicalContact?.id ?? null,
      dueDate: normalizeDate(dto.dueDate),
      notifyOnComplete: dto.notifyOnComplete ?? false,
      completedAt: isClosedStatus(normalizeTodoStatus(dto.status) ?? TodoStatus.PENDING) ? new Date() : null,
      createdById: context.userId,
    });

    const saved = await this.todoRepository.save(todo);
    const hydrated = await this.requireAccessibleTodo(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'create_todo',
      resourceType: 'todo',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        title: hydrated.title,
        status: hydrated.status,
        priority: hydrated.priority,
        assignedProfileId: hydrated.assignedProfileId,
        medicalContactId: hydrated.medicalContactId,
      },
    });

    return mapTodoEntity(hydrated);
  }

  async updateTodo(ownerId: string, todoId: string, dto: UpdateTodoDto, context: TodoAuditContext) {
    const todo = await this.requireWritableTodo(ownerId, todoId);

    if (dto.profileId && dto.profileId !== todo.profileId) {
      await this.profilesService.requireProfilePermission(ownerId, dto.profileId, 'todos.edit');
      todo.profileId = dto.profileId;
    }

    if (dto.title !== undefined) {
      const title = dto.title.trim();
      if (!title) {
        throw new BadRequestException('Please enter a task title.');
      }
      todo.title = title;
    }

    if (dto.description !== undefined) {
      todo.description = normalizeText(dto.description);
    }

    if (dto.priority !== undefined) {
      todo.priority = dto.priority;
    }

    if (dto.status !== undefined) {
      todo.status = normalizeTodoStatus(dto.status) ?? TodoStatus.PENDING;
      todo.completedAt = isClosedStatus(todo.status) ? new Date() : null;
    }

    if (dto.assignedToEmail !== undefined) {
      todo.assignedToEmail = normalizeText(dto.assignedToEmail);
    }

    if (dto.assignedToName !== undefined) {
      todo.assignedToName = normalizeText(dto.assignedToName);
    }

    if (dto.assignedProfileId !== undefined) {
      if (dto.assignedProfileId) {
        await this.profilesService.requireProfilePermission(ownerId, dto.assignedProfileId, 'todos.view');
        todo.assignedProfileId = dto.assignedProfileId;
      } else {
        todo.assignedProfileId = null;
      }
    }

    if (dto.medicalContactId !== undefined) {
      if (dto.medicalContactId) {
        const medicalContact = await this.requireMedicalContact(ownerId, dto.medicalContactId);
        todo.medicalContactId = medicalContact.id;
      } else {
        todo.medicalContactId = null;
      }
    }

    if (todo.assignedToEmail && !todo.assignedToName) {
      throw new BadRequestException('Assigned tasks should include a name.');
    }

    if (dto.dueDate !== undefined) {
      todo.dueDate = normalizeDate(dto.dueDate);
    }

    if (dto.notifyOnComplete !== undefined) {
      todo.notifyOnComplete = dto.notifyOnComplete;
    }

    const saved = await this.todoRepository.save(todo);
    const hydrated = await this.requireAccessibleTodo(ownerId, saved.id);

    await this.logAudit(context, {
      action: 'update_todo',
      resourceType: 'todo',
      resourceId: hydrated.id,
      profileId: hydrated.profileId,
      metadata: {
        title: hydrated.title,
        status: hydrated.status,
        priority: hydrated.priority,
        assignedProfileId: hydrated.assignedProfileId,
        medicalContactId: hydrated.medicalContactId,
      },
    });

    return mapTodoEntity(hydrated);
  }

  async deleteTodo(ownerId: string, todoId: string, context: TodoAuditContext) {
    const todo = await this.requireWritableTodo(ownerId, todoId, 'todos.delete');
    await this.todoRepository.softDelete(todo.id);

    await this.logAudit(context, {
      action: 'delete_todo',
      resourceType: 'todo',
      resourceId: todo.id,
      profileId: todo.profileId,
      metadata: {
        title: todo.title,
      },
    });

    return { message: 'Task deleted successfully.' };
  }

  async getOverdueCount(ownerId: string, query: OverdueCountQueryDto, context: TodoAuditContext) {
    const accessibleProfile = query.profileId
      ? await this.profilesService.requireProfilePermission(ownerId, query.profileId, 'todos.view')
      : null;

    const builder = this.todoRepository
      .createQueryBuilder('todo')
      .leftJoin('todo.profile', 'profile')
      .where(
        accessibleProfile ? '(todo.profileId = :profileId OR todo.assignedProfileId = :profileId)' : 'profile.ownerId = :ownerId',
        accessibleProfile ? { profileId: accessibleProfile.id } : { ownerId },
      )
      .andWhere('todo.deletedAt IS NULL')
      .andWhere('todo.dueDate IS NOT NULL')
      .andWhere('todo.dueDate < :today', { today: startOfToday() })
      .andWhere('todo.status NOT IN (:...closedStatuses)', {
        closedStatuses: [TodoStatus.COMPLETED, TodoStatus.CANCELED, TodoStatus.DONE],
      });

    const count = await builder.getCount();

    await this.logAudit(context, {
      action: 'view_overdue_todo_count',
      resourceType: 'todo',
      profileId: query.profileId ?? null,
      metadata: { count },
    });

    return { count };
  }

  private async requireAccessibleTodo(ownerId: string, todoId: string) {
    const todo = await this.todoRepository.findOne({
      where: {
        id: todoId,
        deletedAt: IsNull(),
      },
      relations: {
        profile: true,
        assignedProfile: true,
        medicalContact: true,
      },
    });

    if (!todo) {
      throw new NotFoundException('Task not found.');
    }

    if (todo.profileId) {
      try {
        await this.profilesService.requireProfilePermission(ownerId, todo.profileId, 'todos.view');
        return todo;
      } catch (error) {
        if (!todo.assignedProfileId) {
          throw error;
        }
      }
    }

    if (todo.assignedProfileId) {
      await this.profilesService.requireProfilePermission(ownerId, todo.assignedProfileId, 'todos.view');
      return todo;
    }

    return todo;
  }

  private async requireWritableTodo(ownerId: string, todoId: string, permission = 'todos.edit') {
    const todo = await this.requireAccessibleTodo(ownerId, todoId);
    await this.profilesService.requireProfilePermission(ownerId, todo.profileId, permission);
    return todo;
  }

  private async requireMedicalContact(ownerId: string, contactId: string) {
    const contact = await this.contactRepository.findOne({
      where: {
        id: contactId,
        ownerId,
        category: ContactCategory.MEDICAL,
        deletedAt: IsNull(),
      },
    });

    if (!contact) {
      throw new BadRequestException('Please select a valid medical contact.');
    }

    return contact;
  }

  private async logAudit(
    context: TodoAuditContext,
    payload: {
      action: string;
      resourceType: string;
      resourceId?: string | null;
      profileId?: string | null;
      metadata?: Record<string, unknown>;
    },
  ) {
    await this.auditLogRepository.save(
      this.auditLogRepository.create({
        userId: context.userId,
        userEmail: context.userEmail,
        userName: context.userFullName ?? context.userEmail,
        action: payload.action,
        resourceType: payload.resourceType,
        resourceId: payload.resourceId ?? null,
        profileId: payload.profileId ?? null,
        ipAddress: context.ipAddress ?? null,
        userAgent: context.userAgent ?? null,
        metadata: payload.metadata ?? {},
      }),
    );
  }
}
