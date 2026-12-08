import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from './index.ts';
import { activityLogs, pillars, subtasks, tasks } from './schema.ts';
import { seedUserWorkspaceIfEmpty } from './seed.ts';

export async function getWorkspaceData(userUid: string) {
  try {
    await seedUserWorkspaceIfEmpty(userUid);

    const userPillars = await db
      .select()
      .from(pillars)
      .where(eq(pillars.userUid, userUid))
      .orderBy(pillars.priorityRank);

    const userTasks = await db
      .select()
      .from(tasks)
      .where(eq(tasks.userUid, userUid))
      .orderBy(desc(tasks.urgencyLevel), desc(tasks.createdAt));

    const taskIds = userTasks.map((t) => t.id);
    const taskSubtasks =
      taskIds.length > 0
        ? await db
            .select()
            .from(subtasks)
            .where(inArray(subtasks.taskId, taskIds))
            .orderBy(subtasks.stepOrder)
        : [];

    const subtasksByTask = new Map<number, typeof taskSubtasks>();
    for (const sub of taskSubtasks) {
      const list = subtasksByTask.get(sub.taskId) ?? [];
      list.push(sub);
      subtasksByTask.set(sub.taskId, list);
    }

    const hydratedTasks = userTasks.map((t) => ({
      ...t,
      subtasks: subtasksByTask.get(t.id) ?? [],
    }));

    const userLogs = await db
      .select()
      .from(activityLogs)
      .where(eq(activityLogs.userUid, userUid))
      .orderBy(desc(activityLogs.startTime));

    return {
      pillars: userPillars,
      tasks: hydratedTasks,
      logs: userLogs,
    };
  } catch (error) {
    console.error('Database query failed in getWorkspaceData:', error);
    throw new Error('No se pudo cargar el espacio de trabajo.', { cause: error });
  }
}

export async function createTaskWithSubtasks(
  userUid: string,
  input: {
    pillarId: number;
    title: string;
    description?: string | null;
    taskCategory: string;
    urgencyLevel: number;
    estimatedMinutes: number;
    dueDate?: string | null;
    subtasks?: Array<{ description: string; suggestedMinutes: number }>;
  }
) {
  try {
    const ownedPillar = await db
      .select()
      .from(pillars)
      .where(and(eq(pillars.id, input.pillarId), eq(pillars.userUid, userUid)));

    if (ownedPillar.length === 0) {
      throw new Error('Pilar no válido para este usuario.');
    }

    const [created] = await db
      .insert(tasks)
      .values({
        userUid,
        pillarId: input.pillarId,
        title: input.title,
        description: input.description ?? null,
        taskCategory: input.taskCategory,
        urgencyLevel: input.urgencyLevel,
        estimatedMinutes: input.estimatedMinutes,
        status: 'pending',
        dueDate: input.dueDate ? new Date(input.dueDate) : null,
      })
      .returning();

    let createdSubtasks: Array<typeof subtasks.$inferSelect> = [];
    if (input.subtasks && input.subtasks.length > 0) {
      createdSubtasks = await db
        .insert(subtasks)
        .values(
          input.subtasks.map((s, idx) => ({
            taskId: created.id,
            stepOrder: idx + 1,
            description: s.description,
            suggestedMinutes: s.suggestedMinutes,
            isCompleted: false,
          }))
        )
        .returning();
    }

    return { ...created, subtasks: createdSubtasks };
  } catch (error) {
    console.error('Database error in createTaskWithSubtasks:', error);
    throw new Error('No se pudo guardar la tarea.', { cause: error });
  }
}

export async function updateTaskFields(
  userUid: string,
  taskId: number,
  updates: {
    status?: string;
    urgencyLevel?: number;
    estimatedMinutes?: number;
    title?: string;
  }
) {
  try {
    const [updated] = await db
      .update(tasks)
      .set({
        ...(updates.status ? { status: updates.status } : {}),
        ...(updates.urgencyLevel !== undefined
          ? { urgencyLevel: updates.urgencyLevel }
          : {}),
        ...(updates.estimatedMinutes !== undefined
          ? { estimatedMinutes: updates.estimatedMinutes }
          : {}),
        ...(updates.title ? { title: updates.title } : {}),
      })
      .where(and(eq(tasks.id, taskId), eq(tasks.userUid, userUid)))
      .returning();

    return updated ?? null;
  } catch (error) {
    console.error('Database error in updateTaskFields:', error);
    throw new Error('No se pudo actualizar la tarea.', { cause: error });
  }
}

export async function deleteTaskById(userUid: string, taskId: number) {
  try {
    const deleted = await db
      .delete(tasks)
      .where(and(eq(tasks.id, taskId), eq(tasks.userUid, userUid)))
      .returning();

    return deleted.length > 0;
  } catch (error) {
    console.error('Database error in deleteTaskById:', error);
    throw new Error('No se pudo eliminar la tarea.', { cause: error });
  }
}

export async function toggleSubtaskCompletion(
  userUid: string,
  subtaskId: number,
  isCompleted: boolean
) {
  try {
    const joined = await db
      .select({ subtask: subtasks, task: tasks })
      .from(subtasks)
      .innerJoin(tasks, eq(subtasks.taskId, tasks.id))
      .where(and(eq(subtasks.id, subtaskId), eq(tasks.userUid, userUid)));

    if (joined.length === 0) return null;

    const [updated] = await db
      .update(subtasks)
      .set({ isCompleted })
      .where(eq(subtasks.id, subtaskId))
      .returning();

    return updated;
  } catch (error) {
    console.error('Database error in toggleSubtaskCompletion:', error);
    throw new Error('No se pudo actualizar la subtarea.', { cause: error });
  }
}

export async function createActivityLog(
  userUid: string,
  input: {
    taskId?: number | null;
    pillarId: number;
    title: string;
    activityType: string;
    startTime: string;
    endTime: string;
    durationMinutes: number;
    productivityRating: string;
    consumptionMode: string;
    outcomeNote?: string | null;
    markTaskCompleted?: boolean;
  }
) {
  try {
    const ownedPillar = await db
      .select()
      .from(pillars)
      .where(and(eq(pillars.id, input.pillarId), eq(pillars.userUid, userUid)));

    if (ownedPillar.length === 0) {
      throw new Error('Pilar no válido para este usuario.');
    }

    let validTaskId: number | null = null;
    if (input.taskId) {
      const ownedTask = await db
        .select()
        .from(tasks)
        .where(and(eq(tasks.id, input.taskId), eq(tasks.userUid, userUid)));
      if (ownedTask.length > 0) {
        validTaskId = input.taskId;
        if (input.markTaskCompleted) {
          await db
            .update(tasks)
            .set({ status: 'completed' })
            .where(and(eq(tasks.id, validTaskId), eq(tasks.userUid, userUid)));
        }
      }
    }

    const [created] = await db
      .insert(activityLogs)
      .values({
        userUid,
        taskId: validTaskId,
        pillarId: input.pillarId,
        title: input.title,
        activityType: input.activityType,
        startTime: new Date(input.startTime),
        endTime: new Date(input.endTime),
        durationMinutes: input.durationMinutes,
        productivityRating: input.productivityRating,
        consumptionMode: input.consumptionMode,
        outcomeNote: input.outcomeNote ?? null,
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database error in createActivityLog:', error);
    throw new Error('No se pudo registrar la actividad.', { cause: error });
  }
}
