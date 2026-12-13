import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../utils/prisma';
import { audit } from '../utils/audit';
import { AppError, forbidden, notFound } from '../utils/errors';
import type { Actor } from '../utils/actor';
import { canSeeClient, clientScope } from '../config/permissions';
import { addDays, startOfLocalDay } from '../utils/dateRange';
import type { taskCreateSchema, taskListSchema, taskUpdateSchema } from '../validators/task.validator';

const include = {
  type: true,
  client: { select: { id: true, name: true, phone: true, stage: { select: { id: true, name: true, color: true } } } },
  assignee: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.TaskInclude;

function assigneeWhere(assignee: string, actor: Actor): Prisma.TaskWhereInput {
  if (actor.role !== 'ADMIN') return { assigneeId: actor.id };
  if (assignee === 'all') return {};
  return { assigneeId: assignee === 'me' ? actor.id : assignee };
}

function statusWhere(status: z.infer<typeof taskListSchema>['status'], now: Date): Prisma.TaskWhereInput {
  const today = startOfLocalDay(now);
  const tomorrow = addDays(today, 1);
  switch (status) {
    case 'open':
      return { doneAt: null };
    case 'overdue':
      return { doneAt: null, dueAt: { lt: now } };
    case 'today':
      return { doneAt: null, dueAt: { gte: now, lt: tomorrow } };
    case 'upcoming':
      return { doneAt: null, dueAt: { gte: tomorrow } };
    case 'done':
      return { doneAt: { not: null } };
    default:
      return {};
  }
}

export async function listTasks(query: z.infer<typeof taskListSchema>, actor: Actor) {
  const now = new Date();
  const base: Prisma.TaskWhereInput[] = [assigneeWhere(query.assignee, actor), { client: { deletedAt: null } }];
  if (query.typeId) base.push({ typeId: query.typeId });
  if (query.clientId) base.push({ clientId: query.clientId });
  const where: Prisma.TaskWhereInput = { AND: [...base, statusWhere(query.status, now)] };

  const countFor = (s: z.infer<typeof taskListSchema>['status']) => prisma.task.count({ where: { AND: [...base, statusWhere(s, now)] } });
  const [items, total, overdue, today, upcoming, done] = await Promise.all([
    prisma.task.findMany({
      where,
      include,
      orderBy: query.status === 'done' ? { doneAt: 'desc' } : { dueAt: 'asc' },
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.task.count({ where }),
    countFor('overdue'),
    countFor('today'),
    countFor('upcoming'),
    countFor('done'),
  ]);
  return { items, total, page: query.page, pageSize: query.pageSize, counts: { overdue, today, upcoming, done, open: overdue + today + upcoming } };
}

async function assertClientAccess(clientId: string, actor: Actor) {
  const client = await prisma.client.findFirst({ where: { id: clientId, deletedAt: null } });
  if (!client) throw notFound();
  if (!canSeeClient(clientScope(actor), client)) throw forbidden();
  return client;
}

async function assertAssignee(userId: string) {
  const u = await prisma.user.findUnique({ where: { id: userId } });
  if (!u || !u.isActive || u.role === 'REGISTRAR') throw new AppError(400, 'client.notAssignable');
}

async function getOwnTask(id: string, actor: Actor) {
  const task = await prisma.task.findUnique({ where: { id } });
  if (!task) throw notFound();
  if (actor.role !== 'ADMIN' && task.assigneeId !== actor.id && task.createdById !== actor.id) throw forbidden();
  return task;
}

export async function createTask(data: z.infer<typeof taskCreateSchema>, actor: Actor) {
  const client = await assertClientAccess(data.clientId, actor);
  // Сатуучу задачаны өзүнө гана коёт; админ — каалаган сатуучуга (демейки — кардардын сатуучусуна)
  const assigneeId = actor.role === 'ADMIN' ? (data.assigneeId ?? client.ownerId ?? actor.id) : actor.id;
  await assertAssignee(assigneeId);
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.create({
      data: { clientId: data.clientId, typeId: data.typeId ?? null, title: data.title, dueAt: new Date(data.dueAt), assigneeId, createdById: actor.id },
      include,
    });
    await tx.activity.create({ data: { clientId: data.clientId, userId: actor.id, type: 'TASK_CREATED', text: task.title, data: { taskId: task.id, dueAt: task.dueAt.toISOString() } } });
    await audit(tx, { userId: actor.id, action: 'task.create', entity: 'Task', entityId: task.id, data: { clientId: data.clientId, title: task.title }, ip: actor.ip });
    return task;
  });
}

export async function updateTask(id: string, data: z.infer<typeof taskUpdateSchema>, actor: Actor) {
  await getOwnTask(id, actor);
  if (data.assigneeId) {
    if (actor.role !== 'ADMIN' && data.assigneeId !== actor.id) throw forbidden();
    await assertAssignee(data.assigneeId);
  }
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.update({
      where: { id },
      data: { ...data, dueAt: data.dueAt ? new Date(data.dueAt) : undefined },
      include,
    });
    await audit(tx, { userId: actor.id, action: 'task.update', entity: 'Task', entityId: id, data, ip: actor.ip });
    return task;
  });
}

export async function completeTask(id: string, result: string | null, actor: Actor) {
  const current = await getOwnTask(id, actor);
  return prisma.$transaction(async (tx) => {
    const task = await tx.task.update({ where: { id }, data: { doneAt: current.doneAt ?? new Date(), result }, include });
    if (!current.doneAt) {
      await tx.activity.create({ data: { clientId: task.clientId, userId: actor.id, type: 'TASK_DONE', text: task.title, data: { taskId: id, result } } });
    }
    await audit(tx, { userId: actor.id, action: 'task.complete', entity: 'Task', entityId: id, ip: actor.ip });
    return task;
  });
}

export async function reopenTask(id: string, actor: Actor) {
  await getOwnTask(id, actor);
  return prisma.task.update({ where: { id }, data: { doneAt: null, result: null }, include });
}

export async function deleteTask(id: string, actor: Actor) {
  await getOwnTask(id, actor);
  await prisma.$transaction(async (tx) => {
    await tx.task.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'task.delete', entity: 'Task', entityId: id, ip: actor.ip });
  });
}
