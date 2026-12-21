import { randomBytes } from 'crypto';
import { Prisma, type StageKind } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../utils/prisma';
import { audit } from '../utils/audit';
import { AppError, notFound } from '../utils/errors';
import type { Actor } from '../utils/actor';
import { hashPassword } from './auth.service';
import { startOfLocalMonth } from '../utils/dateRange';
import { DEFAULT_DASHBOARD, normalizeMenu, type MenuItem, type Widget } from '../config/layout';
import type { reportPageSchema } from '../config/layout';
import type {
  customFieldSchema,
  pipelineSchema,
  settingsSchema,
  sourceSchema,
  stageSchema,
  taskTypeSchema,
  userCreateSchema,
  userUpdateSchema,
} from '../validators/settings.validator';

type Db = typeof prisma | Prisma.TransactionClient;

// ───────────── Дүкөндүн маалыматы ─────────────

export function getSettings(db: Db = prisma) {
  return db.setting.upsert({ where: { id: 1 }, create: { id: 1 }, update: {} });
}

export async function updateSettings(data: z.infer<typeof settingsSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const s = await tx.setting.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
    await audit(tx, { userId: actor.id, action: 'settings.update', entity: 'Setting', entityId: '1', data, ip: actor.ip });
    return s;
  });
}

// ───────────── Frontend үчүн бардык маалымдамалар бир сурамда ─────────────

const staffSelect = { id: true, name: true, role: true, isActive: true } satisfies Prisma.UserSelect;

export async function getReference() {
  const [settings, pipelines, stages, sources, taskTypes, fields, staff, reportPages] = await Promise.all([
    getSettings(),
    prisma.pipeline.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.pipelineStage.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.leadSource.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.taskType.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.customField.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
    prisma.user.findMany({ select: staffSelect, orderBy: [{ isActive: 'desc' }, { name: 'asc' }] }),
    prisma.reportPage.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] }),
  ]);
  const { menu, dashboard, ...rest } = settings;
  return {
    settings: rest,
    layout: {
      menu: (menu as MenuItem[] | null) ?? null,
      dashboard: (dashboard as Widget[] | null) ?? DEFAULT_DASHBOARD,
    },
    pipelines,
    stages,
    sources,
    taskTypes,
    fields,
    staff,
    reportPages,
  };
}

// ───────────── Меню жана башкы бет ─────────────

export async function updateMenu(items: MenuItem[], actor: Actor) {
  const menu = normalizeMenu(items);
  await prisma.$transaction(async (tx) => {
    await tx.setting.upsert({ where: { id: 1 }, create: { id: 1, menu }, update: { menu } });
    await audit(tx, { userId: actor.id, action: 'layout.menu', entity: 'Setting', entityId: '1', ip: actor.ip });
  });
  return menu;
}

export async function updateDashboard(widgets: Widget[], actor: Actor) {
  await prisma.$transaction(async (tx) => {
    await tx.setting.upsert({ where: { id: 1 }, create: { id: 1, dashboard: widgets }, update: { dashboard: widgets } });
    await audit(tx, { userId: actor.id, action: 'layout.dashboard', entity: 'Setting', entityId: '1', data: { widgets: widgets.length }, ip: actor.ip });
  });
  return widgets;
}

/** Менюну же башкы бетти демейки абалына кайтаруу */
export async function resetLayout(part: 'menu' | 'dashboard', actor: Actor) {
  await prisma.$transaction(async (tx) => {
    await tx.setting.upsert({ where: { id: 1 }, create: { id: 1 }, update: { [part]: Prisma.DbNull } });
    await audit(tx, { userId: actor.id, action: `layout.${part}Reset`, entity: 'Setting', entityId: '1', ip: actor.ip });
  });
}

// ───────────── Отчет беттери ─────────────

type ReportPageInput = z.infer<typeof reportPageSchema>;

export async function createReportPage(data: ReportPageInput, actor: Actor) {
  const agg = await prisma.reportPage.aggregate({ _max: { sortOrder: true } });
  return prisma.$transaction(async (tx) => {
    const page = await tx.reportPage.create({ data: { ...data, sortOrder: (agg._max.sortOrder ?? -1) + 1 } });
    await audit(tx, { userId: actor.id, action: 'reportPage.create', entity: 'ReportPage', entityId: page.id, data: { name: page.name }, ip: actor.ip });
    return page;
  });
}

export async function updateReportPage(id: string, data: Partial<ReportPageInput>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const page = await tx.reportPage.update({ where: { id }, data });
    await audit(tx, { userId: actor.id, action: 'reportPage.update', entity: 'ReportPage', entityId: id, data: { name: page.name }, ip: actor.ip });
    return page;
  });
}

export async function deleteReportPage(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const page = await tx.reportPage.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'reportPage.delete', entity: 'ReportPage', entityId: id, data: { name: page.name }, ip: actor.ip });
  });
}

// ───────────── Воронкалар ─────────────

export async function createPipeline(data: z.infer<typeof pipelineSchema>, actor: Actor) {
  const agg = await prisma.pipeline.aggregate({ _max: { sortOrder: true } });
  return prisma.$transaction(async (tx) => {
    const p = await tx.pipeline.create({ data: { name: data.name, color: data.color, sortOrder: (agg._max.sortOrder ?? -1) + 1 } });
    // Жаңы воронка даяр абалда: ар бир түрдөн бир этап (кийин админ өзгөртөт)
    await tx.pipelineStage.createMany({
      data: [
        { pipelineId: p.id, name: 'Жаңы кардар', color: '#5170FF', kind: 'OPEN', openState: 'NEW', sortOrder: 0 },
        { pipelineId: p.id, name: 'Иштелүүдө', color: '#8B5CF6', kind: 'OPEN', openState: 'WORK', sortOrder: 1 },
        { pipelineId: p.id, name: 'Сатылды', color: '#1F7A4D', kind: 'WON', sortOrder: 2 },
        { pipelineId: p.id, name: 'Баш тартты', color: '#8A2A2A', kind: 'LOST', sortOrder: 3 },
      ],
    });
    await audit(tx, { userId: actor.id, action: 'pipeline.create', entity: 'Pipeline', entityId: p.id, data: { name: p.name }, ip: actor.ip });
    return p;
  });
}

async function ensurePipelineRemains(tx: Db, id: string) {
  const others = await tx.pipeline.count({ where: { isActive: true, id: { not: id } } });
  if (others === 0) throw new AppError(400, 'pipeline.last');
}

export async function updatePipeline(id: string, data: Partial<z.infer<typeof pipelineSchema>>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.pipeline.findUnique({ where: { id } });
    if (!current) throw notFound();
    if (data.isActive === false && current.isActive) {
      await ensurePipelineRemains(tx, id);
      const count = await tx.client.count({ where: { deletedAt: null, stage: { pipelineId: id } } });
      if (count > 0) throw new AppError(400, 'pipeline.hasClients', { count });
    }
    const p = await tx.pipeline.update({ where: { id }, data });
    await audit(tx, { userId: actor.id, action: 'pipeline.update', entity: 'Pipeline', entityId: id, data, ip: actor.ip });
    return p;
  });
}

export async function deletePipeline(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const current = await tx.pipeline.findUnique({ where: { id } });
    if (!current) throw notFound();
    if (current.isActive) await ensurePipelineRemains(tx, id);
    const count = await tx.client.count({ where: { stage: { pipelineId: id } } });
    if (count > 0) throw new AppError(400, 'pipeline.hasClients', { count });
    await tx.pipelineStage.deleteMany({ where: { pipelineId: id } });
    await tx.pipeline.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'pipeline.delete', entity: 'Pipeline', entityId: id, data: { name: current.name }, ip: actor.ip });
  });
}

// ───────────── Воронканын этаптары ─────────────

async function nextSortOrder(model: 'pipelineStage' | 'leadSource' | 'taskType' | 'customField', where: object = {}) {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const agg = await (prisma[model] as any).aggregate({ where, _max: { sortOrder: true } });
  return (agg._max.sortOrder ?? -1) + 1;
}

export async function createStage(data: z.infer<typeof stageSchema>, actor: Actor) {
  if (!data.pipelineId) throw new AppError(400, 'v.required');
  const pipeline = await prisma.pipeline.findUnique({ where: { id: data.pipelineId } });
  if (!pipeline) throw notFound();
  const sortOrder = await nextSortOrder('pipelineStage', { pipelineId: data.pipelineId });
  return prisma.$transaction(async (tx) => {
    const s = await tx.pipelineStage.create({ data: { ...data, pipelineId: pipeline.id, sortOrder } });
    await audit(tx, { userId: actor.id, action: 'stage.create', entity: 'PipelineStage', entityId: s.id, data: { name: s.name, kind: s.kind, openState: s.openState }, ip: actor.ip });
    return s;
  });
}

/** Ар бир воронкада ар бир түрдөн (OPEN/WON/LOST) жок дегенде бир активдүү этап калышы керек */
async function ensureKindRemains(tx: Db, stageId: string, kind: StageKind, pipelineId: string) {
  const others = await tx.pipelineStage.count({ where: { pipelineId, kind, isActive: true, id: { not: stageId } } });
  if (others === 0) throw new AppError(400, `stage.last${kind}`);
}

export async function updateStage(id: string, data: Partial<z.infer<typeof stageSchema>>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.pipelineStage.findUnique({ where: { id } });
    if (!current) throw notFound();
    const kindChanges = data.kind && data.kind !== current.kind;
    const deactivates = data.isActive === false && current.isActive;
    if (current.isActive && (kindChanges || deactivates)) await ensureKindRemains(tx, id, current.kind, current.pipelineId);
    if (deactivates) {
      const count = await tx.client.count({ where: { stageId: id, deletedAt: null } });
      if (count > 0) throw new AppError(400, 'stage.hasClients', { count });
    }
    // Этапты башка воронкага көчүрүүгө болбойт
    const { pipelineId: _ignored, ...rest } = data;
    const s = await tx.pipelineStage.update({ where: { id }, data: rest });
    await audit(tx, { userId: actor.id, action: 'stage.update', entity: 'PipelineStage', entityId: id, data, ip: actor.ip });
    return s;
  });
}

export async function deleteStage(id: string, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await tx.pipelineStage.findUnique({ where: { id } });
    if (!current) throw notFound();
    if (current.isActive) await ensureKindRemains(tx, id, current.kind, current.pipelineId);
    const count = await tx.client.count({ where: { stageId: id } });
    if (count > 0) throw new AppError(400, 'stage.hasClients', { count });
    await tx.pipelineStage.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'stage.delete', entity: 'PipelineStage', entityId: id, data: { name: current.name }, ip: actor.ip });
  });
}

/** Тартипти өзгөртүү: ids — жаңы тартиптеги бардык id'лер */
export async function reorder(model: 'pipeline' | 'pipelineStage' | 'leadSource' | 'taskType' | 'customField', ids: string[], actor: Actor) {
  await prisma.$transaction(async (tx) => {
    for (const [index, id] of ids.entries()) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      await (tx[model] as any).update({ where: { id }, data: { sortOrder: index } });
    }
    await audit(tx, { userId: actor.id, action: `${model}.reorder`, entity: model, data: { ids }, ip: actor.ip });
  });
}

// ───────────── Булактар, задача түрлөрү, кошумча талаалар ─────────────

export async function createSource(data: z.infer<typeof sourceSchema>, actor: Actor) {
  const sortOrder = await nextSortOrder('leadSource');
  return prisma.$transaction(async (tx) => {
    const s = await tx.leadSource.create({ data: { ...data, sortOrder } });
    await audit(tx, { userId: actor.id, action: 'source.create', entity: 'LeadSource', entityId: s.id, data: { name: s.name }, ip: actor.ip });
    return s;
  });
}

export async function updateSource(id: string, data: Partial<z.infer<typeof sourceSchema>>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const s = await tx.leadSource.update({ where: { id }, data });
    await audit(tx, { userId: actor.id, action: 'source.update', entity: 'LeadSource', entityId: id, data, ip: actor.ip });
    return s;
  });
}

export async function deleteSource(id: string, actor: Actor) {
  const used = await prisma.client.count({ where: { sourceId: id } });
  if (used > 0) throw new AppError(400, 'common.inUse');
  await prisma.$transaction(async (tx) => {
    await tx.leadSource.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'source.delete', entity: 'LeadSource', entityId: id, ip: actor.ip });
  });
}

export async function createTaskType(data: z.infer<typeof taskTypeSchema>, actor: Actor) {
  const sortOrder = await nextSortOrder('taskType');
  return prisma.$transaction(async (tx) => {
    const s = await tx.taskType.create({ data: { ...data, sortOrder } });
    await audit(tx, { userId: actor.id, action: 'taskType.create', entity: 'TaskType', entityId: s.id, data: { name: s.name }, ip: actor.ip });
    return s;
  });
}

export async function updateTaskType(id: string, data: Partial<z.infer<typeof taskTypeSchema>>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const s = await tx.taskType.update({ where: { id }, data });
    await audit(tx, { userId: actor.id, action: 'taskType.update', entity: 'TaskType', entityId: id, data, ip: actor.ip });
    return s;
  });
}

export async function deleteTaskType(id: string, actor: Actor) {
  const used = await prisma.task.count({ where: { typeId: id } });
  if (used > 0) throw new AppError(400, 'common.inUse');
  await prisma.$transaction(async (tx) => {
    await tx.taskType.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'taskType.delete', entity: 'TaskType', entityId: id, ip: actor.ip });
  });
}

export async function createField(data: z.infer<typeof customFieldSchema>, actor: Actor) {
  const sortOrder = await nextSortOrder('customField');
  return prisma.$transaction(async (tx) => {
    const f = await tx.customField.create({ data: { ...data, sortOrder } });
    await audit(tx, { userId: actor.id, action: 'field.create', entity: 'CustomField', entityId: f.id, data: { label: f.label, type: f.type }, ip: actor.ip });
    return f;
  });
}

export async function updateField(id: string, data: z.infer<typeof customFieldSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const f = await tx.customField.update({ where: { id }, data });
    await audit(tx, { userId: actor.id, action: 'field.update', entity: 'CustomField', entityId: id, data, ip: actor.ip });
    return f;
  });
}

/** Талааны өчүрүү: кардарлардагы маанилер сакталып калат, бирок эч жерде көрүнбөйт */
export async function deleteField(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    await tx.customField.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'field.delete', entity: 'CustomField', entityId: id, ip: actor.ip });
  });
}

// ───────────── Колдонуучулар ─────────────

const userSelect = {
  id: true,
  name: true,
  username: true,
  email: true,
  role: true,
  phone: true,
  isActive: true,
  isDemo: true,
  isOwner: true,
  lastLoginAt: true,
  lockedUntil: true,
  createdAt: true,
} satisfies Prisma.UserSelect;

/** Кызматкерлердин тизмеси жана ар биринин жүктөмү (админ көзөмөлү үчүн). */
export async function listUsers(now: Date = new Date()) {
  const monthStart = startOfLocalMonth(now);
  const [users, open, won, registered, overdue, openTasks, lastAction] = await Promise.all([
    prisma.user.findMany({ select: userSelect, orderBy: [{ isActive: 'desc' }, { name: 'asc' }] }),
    prisma.client.groupBy({ by: ['ownerId'], where: { deletedAt: null, ownerId: { not: null }, stage: { kind: 'OPEN' } }, _count: { _all: true } }),
    prisma.client.groupBy({ by: ['ownerId'], where: { deletedAt: null, ownerId: { not: null }, wonAt: { gte: monthStart } }, _count: { _all: true } }),
    prisma.client.groupBy({ by: ['createdById'], where: { deletedAt: null, createdAt: { gte: monthStart } }, _count: { _all: true } }),
    prisma.task.groupBy({ by: ['assigneeId'], where: { doneAt: null, dueAt: { lt: now } }, _count: { _all: true } }),
    prisma.task.groupBy({ by: ['assigneeId'], where: { doneAt: null }, _count: { _all: true } }),
    prisma.auditLog.groupBy({ by: ['userId'], where: { userId: { not: null } }, _max: { createdAt: true } }),
  ]);
  const count = <K extends string>(rows: Array<Record<K, string | null> & { _count: { _all: number } }>, key: K) =>
    Object.fromEntries(rows.map((r) => [r[key] as string, r._count._all]));
  const openMap = count(open, 'ownerId');
  const wonMap = count(won, 'ownerId');
  const regMap = count(registered, 'createdById');
  const overdueMap = count(overdue, 'assigneeId');
  const tasksMap = count(openTasks, 'assigneeId');
  const lastMap = Object.fromEntries(lastAction.map((r) => [r.userId as string, r._max.createdAt]));
  return users.map((u) => ({
    ...u,
    stats: {
      openClients: openMap[u.id] ?? 0,
      wonThisMonth: wonMap[u.id] ?? 0,
      registeredThisMonth: regMap[u.id] ?? 0,
      openTasks: tasksMap[u.id] ?? 0,
      overdueTasks: overdueMap[u.id] ?? 0,
      lastActionAt: lastMap[u.id] ?? null,
    },
  }));
}

export async function unlockUser(id: string, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const u = await tx.user.update({ where: { id }, data: { lockedUntil: null, failedLoginCount: 0 }, select: userSelect });
    await audit(tx, { userId: actor.id, action: 'user.unlock', entity: 'User', entityId: id, ip: actor.ip });
    return u;
  });
}

/**
 * Кызматкердин иштеп жаткан кардарларын (OPEN этаптагы) жана аткарыла элек тапшырмаларын
 * башка сатуучуга өткөрөт. Мисалы, кызматкер иштен кеткенде.
 */
export async function transferClients(fromId: string, toUserId: string, actor: Actor) {
  if (fromId === toUserId) throw new AppError(400, 'user.transferSame');
  return prisma.$transaction(async (tx) => {
    const from = await tx.user.findUnique({ where: { id: fromId }, select: { id: true, name: true } });
    if (!from) throw notFound();
    const to = await tx.user.findFirst({ where: { id: toUserId, isActive: true, role: { in: ['SELLER', 'ADMIN'] } }, select: { id: true, name: true } });
    if (!to) throw new AppError(400, 'client.notAssignable');
    const clients = await tx.client.findMany({ where: { ownerId: fromId, deletedAt: null, stage: { kind: 'OPEN' } }, select: { id: true } });
    const ids = clients.map((c) => c.id);
    if (ids.length) {
      await tx.client.updateMany({ where: { id: { in: ids } }, data: { ownerId: to.id } });
      await tx.activity.createMany({
        data: ids.map((clientId) => ({ clientId, userId: actor.id, type: 'ASSIGNED' as const, data: { owner: to.name, from: from.name } })),
      });
    }
    const tasks = await tx.task.updateMany({ where: { assigneeId: fromId, doneAt: null }, data: { assigneeId: to.id } });
    await audit(tx, {
      userId: actor.id,
      action: 'user.transferClients',
      entity: 'User',
      entityId: fromId,
      data: { to: to.name, clients: ids.length, tasks: tasks.count },
      ip: actor.ip,
    });
    return { clients: ids.length, tasks: tasks.count };
  });
}

export async function createUser(data: z.infer<typeof userCreateSchema>, actor: Actor) {
  const { password, ...rest } = data;
  return prisma.$transaction(async (tx) => {
    // Google менен гана кире турган колдонуучуга эч ким билбеген кокус сырсөз коюлат
    const passwordHash = await hashPassword(password ?? randomBytes(32).toString('hex'));
    const u = await tx.user.create({ data: { ...rest, passwordHash }, select: userSelect });
    await audit(tx, { userId: actor.id, action: 'user.create', entity: 'User', entityId: u.id, data: { username: u.username, role: u.role, email: u.email }, ip: actor.ip });
    return u;
  });
}

export async function updateUser(id: string, data: z.infer<typeof userUpdateSchema>, actor: Actor) {
  if (id === actor.id && (data.isActive === false || (data.role && data.role !== 'ADMIN'))) {
    throw new AppError(400, 'user.cannotDisableSelf');
  }
  const { password, ...rest } = data;
  const update: Prisma.UserUpdateInput = { ...rest };
  // Сырсөз, роль же статус өзгөрсө — эски сессиялар жараксыз болот
  if (password || data.role || data.isActive === false) update.tokenVersion = { increment: 1 };
  if (password) {
    update.passwordHash = await hashPassword(password);
    update.failedLoginCount = 0;
    update.lockedUntil = null;
  }
  return prisma.$transaction(async (tx) => {
    const target = await tx.user.findUnique({ where: { id }, select: { role: true, isActive: true, isOwner: true } });
    // Башкы админди (дүкөндүн ээсин) өзүнөн башка эч ким өзгөртө албайт: бөгөттөө, роль, сырсөз, логин
    if (target?.isOwner && id !== actor.id) throw new AppError(403, 'user.ownerProtected');
    // Системада жок дегенде бир иштеген админ калышы керек
    if (data.isActive === false || (data.role && data.role !== 'ADMIN')) {
      if (target?.role === 'ADMIN' && target.isActive) {
        const others = await tx.user.count({ where: { role: 'ADMIN', isActive: true, id: { not: id } } });
        if (others === 0) throw new AppError(400, 'user.lastAdmin');
      }
    }
    const u = await tx.user.update({ where: { id }, data: update, select: userSelect });
    await audit(tx, { userId: actor.id, action: 'user.update', entity: 'User', entityId: id, data: { ...rest, passwordChanged: !!password }, ip: actor.ip });
    return u;
  });
}

// ───────────── Аудит журналы ─────────────

export async function listAudit(page: number, pageSize: number, userId?: string) {
  const where: Prisma.AuditLogWhereInput = userId ? { userId } : {};
  const [items, total] = await Promise.all([
    prisma.auditLog.findMany({
      where,
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.auditLog.count({ where }),
  ]);
  return { items, total, page, pageSize };
}
