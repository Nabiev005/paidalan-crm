import type { ActivityType, Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../utils/prisma';
import { audit } from '../utils/audit';
import { AppError, forbidden, notFound } from '../utils/errors';
import type { Actor } from '../utils/actor';
import { canSeeClient, clientScope, hasPermission, type ClientScope } from '../config/permissions';
import { mergeFieldValues, type FieldDef } from '../utils/customFields';
import { addDays, parseLocalDate, resolveRange, startOfLocalDay } from '../utils/dateRange';
import { pickLeastLoaded } from '../utils/stats';
import { linkToOpenShift } from './cash.service';
import { getSettings } from './settings.service';
import type {
  boardSchema,
  clientCreateSchema,
  clientListSchema,
  clientUpdateSchema,
  contactSchema,
  moveStageSchema,
  purchaseInputSchema,
} from '../validators/client.validator';

type Tx = Prisma.TransactionClient;

export const TX_OPTIONS = { timeout: 20000, maxWait: 10000 };

// ───────────── Жардамчылар ─────────────

/** Колдонуучу көрө ала турган кардарлардын шарты */
export function scopeWhere(scope: ClientScope): Prisma.ClientWhereInput {
  if (scope.kind === 'all') return {};
  if (scope.kind === 'seller') return { OR: [{ ownerId: scope.userId }, { ownerId: null }] };
  return { createdById: scope.userId };
}

/** Аты же телефон боюнча издөө (телефондо боштук, + белгилери эске алынбайт) */
export function searchWhere(q?: string): Prisma.ClientWhereInput {
  if (!q) return {};
  const digits = q.replace(/\D/g, '');
  const or: Prisma.ClientWhereInput[] = [{ name: { contains: q, mode: 'insensitive' } }];
  if (digits.length >= 3) {
    // 0700123456 жана +996700123456 бирдей табылышы үчүн алдыңкы 0'ду алып салабыз
    const tail = digits.replace(/^(996|0)/, '');
    or.push({ phone: { contains: tail } }, { phone2: { contains: tail } });
  }
  return { OR: or };
}

async function loadFieldDefs(db: Tx | typeof prisma = prisma): Promise<FieldDef[]> {
  return db.customField.findMany({ select: { id: true, label: true, type: true, options: true, required: true, isActive: true } });
}

function validateFields(defs: FieldDef[], input: Record<string, unknown>, existing?: Record<string, unknown>) {
  const { values, issues } = mergeFieldValues(defs, input, existing);
  if (issues.length) throw new AppError(400, issues[0].code, { field: issues[0].label });
  return values;
}

function logActivity(tx: Tx, clientId: string, userId: string | null, type: ActivityType, text?: string | null, data?: Prisma.InputJsonValue) {
  return tx.activity.create({ data: { clientId, userId, type, text: text ?? null, data } });
}

const listInclude = {
  stage: { select: { id: true, name: true, color: true, kind: true, pipelineId: true } },
  source: { select: { id: true, name: true, color: true } },
  owner: { select: { id: true, name: true } },
  createdBy: { select: { id: true, name: true } },
} satisfies Prisma.ClientInclude;

/** Кардарды текшерип алат: бар, өчүрүлгөн эмес жана колдонуучу көрө алат */
async function getVisibleClient(tx: Tx | typeof prisma, id: string, actor: Actor) {
  const client = await tx.client.findFirst({ where: { id, deletedAt: null }, include: { stage: true } });
  if (!client) throw notFound();
  if (!canSeeClient(clientScope(actor), client)) throw forbidden();
  return client;
}

/** Сатуучу өзгөртө алабы: өзүнүкү же эч кимге бекитилбеген (анда ага бекитилет) */
function assertCanWork(actor: Actor, client: { ownerId: string | null }) {
  if (actor.role === 'ADMIN') return;
  if (actor.role === 'SELLER' && (client.ownerId === actor.id || client.ownerId === null)) return;
  throw forbidden();
}

async function assertSeller(tx: Tx | typeof prisma, userId: string) {
  const u = await tx.user.findUnique({ where: { id: userId }, select: { role: true, isActive: true } });
  if (!u || !u.isActive || (u.role !== 'SELLER' && u.role !== 'ADMIN')) throw new AppError(400, 'client.notAssignable');
}

async function findDuplicate(tx: Tx | typeof prisma, phone: string, exceptId?: string) {
  return tx.client.findFirst({
    where: { deletedAt: null, OR: [{ phone }, { phone2: phone }], ...(exceptId ? { id: { not: exceptId } } : {}) },
    select: { id: true, name: true, owner: { select: { name: true } } },
  });
}

async function throwIfDuplicate(tx: Tx | typeof prisma, phones: (string | null | undefined)[], exceptId?: string) {
  for (const phone of phones) {
    if (!phone) continue;
    const dup = await findDuplicate(tx, phone, exceptId);
    if (dup) throw new AppError(409, 'client.duplicatePhone', { name: dup.name, owner: dup.owner?.name ?? '—' });
  }
}

/** Автоматтык бөлүштүрүү: эң аз ачык кардары бар активдүү сатуучу */
async function autoOwner(tx: Tx): Promise<string | null> {
  const sellers = await tx.user.findMany({ where: { role: 'SELLER', isActive: true }, select: { id: true }, orderBy: { createdAt: 'asc' } });
  if (!sellers.length) return null;
  const counts = await tx.client.groupBy({
    by: ['ownerId'],
    where: { deletedAt: null, ownerId: { in: sellers.map((s) => s.id) }, stage: { kind: 'OPEN' } },
    _count: { _all: true },
  });
  const map = Object.fromEntries(counts.map((c) => [c.ownerId as string, c._count._all]));
  return pickLeastLoaded(sellers.map((s) => s.id), map);
}

// ───────────── Тизме, такта, карточка ─────────────

/**
 * Ачык кардардын үч абалы (эсеп да ушуну колдонот). Ар бир ачык кадамдын түрүн админ өзү тандайт (`openState`):
 * NEW: «Необработан» кадамында турат жана бир да сүйлөшүү жазылган эмес;
 * WORK: «В работе» кадамында, ошондуктан саны эсептеги кадамдын саны менен дал келет;
 * PROCESS: калган ачык кардарлар.
 */
export async function openStateWhere(): Promise<Record<'NEW' | 'WORK' | 'PROCESS', Prisma.ClientWhereInput>> {
  const stages = await prisma.pipelineStage.findMany({ where: { kind: 'OPEN', isActive: true, openState: { in: ['NEW', 'WORK'] } }, select: { id: true, openState: true } });
  const first = stages.filter((s) => s.openState === 'NEW').map((s) => s.id);
  const second = stages.filter((s) => s.openState === 'WORK').map((s) => s.id);
  return {
    NEW: { stageId: { in: first }, lastContactAt: null },
    WORK: { stageId: { in: second } },
    PROCESS: { stage: { kind: 'OPEN' }, stageId: { notIn: second }, NOT: { stageId: { in: first }, lastContactAt: null } },
  };
}

export async function listClients(query: z.infer<typeof clientListSchema>, actor: Actor) {
  const { page, pageSize, q, pipelineId, stageId, sourceId, ownerId, createdById, kind, sort, preset, from, to } = query;
  const and: Prisma.ClientWhereInput[] = [{ deletedAt: null }, scopeWhere(clientScope(actor)), searchWhere(q)];
  if (pipelineId) and.push({ stageId: { in: (await prisma.pipelineStage.findMany({ where: { pipelineId }, select: { id: true } })).map((x) => x.id) } });
  if (stageId) and.push({ stageId });
  if (sourceId) and.push({ sourceId });
  if (ownerId) and.push({ ownerId: ownerId === 'none' ? null : ownerId });
  if (createdById) and.push({ createdById });
  if (preset) {
    const range = resolveRange(preset, from, to);
    and.push({ createdAt: { gte: range.start, lt: range.end } });
  }
  const kindWhere: Record<NonNullable<typeof kind>, Prisma.ClientWhereInput> = {
    ...(await openStateWhere()),
    WON: { stage: { kind: 'WON' } },
    LOST: { stage: { kind: 'LOST' } },
  };
  const where: Prisma.ClientWhereInput = { AND: kind ? [...and, kindWhere[kind]] : and };
  const countOf = (k: NonNullable<typeof kind>) => prisma.client.count({ where: { AND: [...and, kindWhere[k]] } });
  const orderBy: Prisma.ClientOrderByWithRelationInput = sort === 'name' ? { name: 'asc' } : { [sort]: 'desc' };

  const [items, total, NEW, WORK, PROCESS, WON, LOST] = await Promise.all([
    prisma.client.findMany({
      where,
      include: {
        ...listInclude,
        tasks: { where: { doneAt: null }, orderBy: { dueAt: 'asc' }, take: 1, select: { id: true, title: true, dueAt: true } },
        _count: { select: { purchases: true } },
      },
      orderBy,
      skip: (page - 1) * pageSize,
      take: pageSize,
    }),
    prisma.client.count({ where }),
    // Чиптердеги сандар үчүн (kind чыпкасысыз)
    countOf('NEW'),
    countOf('WORK'),
    countOf('PROCESS'),
    countOf('WON'),
    countOf('LOST'),
  ]);

  const counts = { ALL: NEW + WORK + PROCESS + WON + LOST, NEW, WORK, PROCESS, WON, LOST };

  return {
    items: items.map(({ tasks, _count, ...c }) => ({ ...c, nextTask: tasks[0] ?? null, purchaseCount: _count.purchases })),
    total,
    page,
    pageSize,
    counts,
  };
}

/** Берилген воронка, же биринчи активдүү воронка */
export async function resolvePipeline(tx: Tx | typeof prisma, pipelineId?: string | null) {
  const pipeline = pipelineId
    ? await tx.pipeline.findFirst({ where: { id: pipelineId } })
    : await tx.pipeline.findFirst({ where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  if (!pipeline) throw notFound();
  return pipeline;
}

/** Воронканын тактасы: ар бир активдүү этап өз кардарлары менен */
export async function getBoard(query: z.infer<typeof boardSchema>, actor: Actor) {
  const pipeline = await resolvePipeline(prisma, query.pipelineId);
  const stages = await prisma.pipelineStage.findMany({ where: { pipelineId: pipeline.id, isActive: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  const closedSince = addDays(startOfLocalDay(new Date()), -query.closedDays);
  const base: Prisma.ClientWhereInput[] = [{ deletedAt: null }, scopeWhere(clientScope(actor)), searchWhere(query.q)];
  if (query.sourceId) base.push({ sourceId: query.sourceId });
  if (query.ownerId) base.push({ ownerId: query.ownerId === 'none' ? null : query.ownerId });

  const now = new Date();
  const columns = await Promise.all(
    stages.map(async (stage) => {
      const where: Prisma.ClientWhereInput = {
        AND: [...base, { stageId: stage.id }, stage.kind === 'OPEN' ? {} : { stageChangedAt: { gte: closedSince } }],
      };
      const [clients, total] = await Promise.all([
        prisma.client.findMany({
          where,
          include: {
            source: { select: { id: true, name: true, color: true } },
            owner: { select: { id: true, name: true } },
            tasks: { where: { doneAt: null }, orderBy: { dueAt: 'asc' }, take: 1, select: { id: true, title: true, dueAt: true } },
            purchases: { select: { amount: true } },
          },
          orderBy: { stageChangedAt: 'desc' },
          take: 100,
        }),
        prisma.client.count({ where }),
      ]);
      return {
        stage,
        total,
        clients: clients.map(({ tasks, purchases, ...c }) => ({
          ...c,
          nextTask: tasks[0] ?? null,
          overdue: !!tasks[0] && tasks[0].dueAt < now,
          purchaseTotal: purchases.reduce((s, p) => s + p.amount, 0),
        })),
      };
    }),
  );
  return { pipeline, columns, closedDays: query.closedDays };
}

export async function getClient(id: string, actor: Actor) {
  const client = await prisma.client.findFirst({
    where: { id, deletedAt: null },
    include: {
      ...listInclude,
      purchases: { include: { seller: { select: { id: true, name: true } } }, orderBy: { purchasedAt: 'desc' } },
      tasks: {
        include: { type: true, assignee: { select: { id: true, name: true } } },
        orderBy: [{ doneAt: { sort: 'asc', nulls: 'first' } }, { dueAt: 'asc' }],
      },
      activities: { include: { user: { select: { id: true, name: true } } }, orderBy: { createdAt: 'desc' }, take: 100 },
    },
  });
  if (!client) throw notFound();
  if (!canSeeClient(clientScope(actor), client)) throw forbidden();
  // Регистратор кардардын сатуу жана задача тарыхын көрбөйт
  if (actor.role === 'REGISTRAR') return { ...client, purchases: [], tasks: [], activities: client.activities.filter((a) => a.type === 'CREATED') };
  return client;
}

// ───────────── Каттоо жана өзгөртүү ─────────────

export async function createClient(data: z.infer<typeof clientCreateSchema>, actor: Actor) {
  const defs = await loadFieldDefs();
  const fields = validateFields(defs, data.fields);

  return prisma.$transaction(async (tx) => {
    await throwIfDuplicate(tx, [data.phone, data.phone2]);

    const source = await tx.leadSource.findUnique({ where: { id: data.sourceId } });
    if (!source) throw notFound();

    // Этап: регистратор жана сатуучу биринчи OPEN этапка гана каттайт
    let stageId = data.stageId;
    if (!stageId || actor.role !== 'ADMIN') {
      const pipeline = await resolvePipeline(tx, data.pipelineId);
      if (!pipeline.isActive) throw new AppError(400, 'v.invalid');
      // Жаңы кардар «Необработан» кадамына түшөт (андай кадам жок болсо, биринчи ачык кадамга)
      const first = await tx.pipelineStage.findFirst({ where: { pipelineId: pipeline.id, kind: 'OPEN', isActive: true }, orderBy: [{ openState: 'asc' }, { sortOrder: 'asc' }, { createdAt: 'asc' }] });
      if (!first) throw new AppError(400, 'stage.lastOPEN');
      stageId = first.id;
    } else {
      const st = await tx.pipelineStage.findUnique({ where: { id: stageId } });
      if (!st || st.kind !== 'OPEN') throw new AppError(400, 'v.invalid');
    }

    // Жооптуу сатуучу
    let ownerId: string | null = null;
    if (actor.role === 'SELLER') ownerId = actor.id;
    else if (actor.role === 'ADMIN' && data.ownerId !== undefined) ownerId = data.ownerId;
    if (ownerId) await assertSeller(tx, ownerId);
    if (!ownerId && data.ownerId === undefined && (await getSettings(tx)).autoAssign) ownerId = await autoOwner(tx);

    const client = await tx.client.create({
      data: {
        name: data.name,
        phone: data.phone,
        phone2: data.phone2 ?? null,
        sourceId: data.sourceId,
        stageId,
        ownerId,
        createdById: actor.id,
        fields,
        note: data.note,
      },
      include: listInclude,
    });
    await logActivity(tx, client.id, actor.id, 'CREATED', null, { source: source.name, stage: client.stage.name });
    if (ownerId && ownerId !== actor.id) await logActivity(tx, client.id, actor.id, 'ASSIGNED', null, { owner: client.owner?.name ?? null });
    await audit(tx, { userId: actor.id, action: 'client.create', entity: 'Client', entityId: client.id, data: { name: client.name, phone: client.phone }, ip: actor.ip });
    return client;
  }, TX_OPTIONS);
}

export async function updateClient(id: string, data: z.infer<typeof clientUpdateSchema>, actor: Actor) {
  const defs = data.fields ? await loadFieldDefs() : [];
  return prisma.$transaction(async (tx) => {
    const current = await getVisibleClient(tx, id, actor);
    assertCanWork(actor, current);
    await throwIfDuplicate(tx, [data.phone !== current.phone ? data.phone : null, data.phone2 && data.phone2 !== current.phone2 ? data.phone2 : null], id);

    const update: Prisma.ClientUncheckedUpdateInput = {};
    const changed: string[] = [];
    for (const key of ['name', 'phone', 'phone2', 'sourceId', 'note'] as const) {
      if (data[key] !== undefined && data[key] !== current[key]) {
        (update as Record<string, unknown>)[key] = data[key];
        changed.push(key);
      }
    }
    if (data.fields) {
      const fields = validateFields(defs, data.fields, current.fields as Record<string, unknown>);
      if (JSON.stringify(fields) !== JSON.stringify(current.fields)) {
        update.fields = fields;
        changed.push('fields');
      }
    }
    if (actor.role === 'SELLER' && !current.ownerId) update.ownerId = actor.id;
    if (!changed.length && !update.ownerId) return tx.client.findUniqueOrThrow({ where: { id }, include: listInclude });

    const client = await tx.client.update({ where: { id }, data: update, include: listInclude });
    if (changed.length) await logActivity(tx, id, actor.id, 'UPDATED', null, { changed });
    await audit(tx, { userId: actor.id, action: 'client.update', entity: 'Client', entityId: id, data: { changed }, ip: actor.ip });
    return client;
  }, TX_OPTIONS);
}

/** Сатып алууну жазуу (кардар WON этапка өткөндө же кийин кошумча сатып алганда) */
async function insertPurchase(tx: Tx, clientId: string, sellerId: string, p: z.infer<typeof purchaseInputSchema>, actorId: string) {
  const purchasedAt = p.purchasedAt ? addDays(parseLocalDate(p.purchasedAt), 0) : new Date();
  const purchase = await tx.purchase.create({
    data: { clientId, sellerId, product: p.product, amount: p.amount, paymentMethod: p.paymentMethod, note: p.note, purchasedAt, shiftId: await linkToOpenShift(tx, purchasedAt, actorId, sellerId) },
  });
  await logActivity(tx, clientId, actorId, 'PURCHASE', p.product, { amount: p.amount, purchaseId: purchase.id });
  return purchase;
}

export async function moveStage(id: string, data: z.infer<typeof moveStageSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getVisibleClient(tx, id, actor);
    assertCanWork(actor, current);
    const target = await tx.pipelineStage.findFirst({ where: { id: data.stageId, isActive: true } });
    if (!target) throw notFound();
    if (target.id === current.stageId) return tx.client.findUniqueOrThrow({ where: { id }, include: listInclude });

    const update: Prisma.ClientUncheckedUpdateInput = { stageId: target.id, stageChangedAt: new Date() };
    if (actor.role === 'SELLER' && !current.ownerId) update.ownerId = actor.id;
    const sellerId = (update.ownerId as string | undefined) ?? current.ownerId ?? actor.id;

    if (target.kind === 'WON') {
      const hasPurchase = (await tx.purchase.count({ where: { clientId: id } })) > 0;
      if (!data.purchase && !hasPurchase) throw new AppError(400, 'client.purchaseRequired', { stage: target.name });
      if (data.purchase) await insertPurchase(tx, id, sellerId, data.purchase, actor.id);
      update.wonAt = current.wonAt ?? new Date();
      update.lostReason = null;
    } else if (target.kind === 'LOST') {
      if (!data.lostReason) throw new AppError(400, 'client.lostReasonRequired');
      update.lostReason = data.lostReason;
    } else {
      update.lostReason = null;
      // Баш тарткан кардар кайра ишке алынды: эски «баш тартты» жыйынтыгы калбасын
      if (current.lastOutcome === 'REFUSED') update.lastOutcome = 'CALL_LATER';
    }

    const client = await tx.client.update({ where: { id }, data: update, include: listInclude });
    await logActivity(tx, id, actor.id, 'STAGE_CHANGED', target.kind === 'LOST' ? data.lostReason : null, {
      from: current.stage.name,
      to: target.name,
      fromColor: current.stage.color,
      toColor: target.color,
    });
    await audit(tx, { userId: actor.id, action: 'client.stage', entity: 'Client', entityId: id, data: { from: current.stage.name, to: target.name }, ip: actor.ip });
    return client;
  }, TX_OPTIONS);
}

/** Сатуучуну бекитүү: админ — каалаганга; сатуучу — бекитилбеген кардарды өзүнө алат */
export async function assignClient(id: string, ownerId: string | null, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getVisibleClient(tx, id, actor);
    if (!hasPermission(actor.role, 'clients.assign')) {
      if (actor.role !== 'SELLER' || ownerId !== actor.id) throw forbidden();
      if (current.ownerId && current.ownerId !== actor.id) throw new AppError(409, 'client.alreadyTaken');
    }
    if (ownerId) await assertSeller(tx, ownerId);
    const client = await tx.client.update({ where: { id }, data: { ownerId }, include: listInclude });
    await logActivity(tx, id, actor.id, 'ASSIGNED', null, { owner: client.owner?.name ?? null });
    await audit(tx, { userId: actor.id, action: 'client.assign', entity: 'Client', entityId: id, data: { ownerId }, ip: actor.ip });
    return client;
  });
}

export async function addNote(id: string, text: string, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getVisibleClient(tx, id, actor);
    assertCanWork(actor, current);
    return tx.activity.create({ data: { clientId: id, userId: actor.id, type: 'NOTE', text }, include: { user: { select: { id: true, name: true } } } });
  });
}

/**
 * Кардар менен сүйлөшүүнү жазат: жыйынтыгы жана кардар эмне дегени.
 * «Баш тартты» болсо, кардар ошол сатуу жолунун «Баш тартты» кадамына да өтөт.
 */
export async function addContact(id: string, data: z.infer<typeof contactSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getVisibleClient(tx, id, actor);
    assertCanWork(actor, current);
    if (data.outcome === 'REFUSED' && !data.text) throw new AppError(400, 'client.refuseTextRequired');

    const now = new Date();
    const update: Prisma.ClientUncheckedUpdateInput = { lastOutcome: data.outcome, lastContactAt: now };
    if (actor.role === 'SELLER' && !current.ownerId) update.ownerId = actor.id;
    const ownerId = (update.ownerId as string | undefined) ?? current.ownerId ?? actor.id;

    const activity = await tx.activity.create({
      data: { clientId: id, userId: actor.id, type: 'CONTACT', outcome: data.outcome, text: data.text, createdAt: now },
      include: { user: { select: { id: true, name: true } } },
    });

    if (data.outcome === 'REFUSED' && current.stage.kind === 'OPEN') {
      const lost = await tx.pipelineStage.findFirst({ where: { pipelineId: current.stage.pipelineId, kind: 'LOST', isActive: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
      if (!lost) throw new AppError(400, 'stage.lastLOST');
      Object.assign(update, { stageId: lost.id, stageChangedAt: now, lostReason: data.text });
      await logActivity(tx, id, actor.id, 'STAGE_CHANGED', null, { from: current.stage.name, to: lost.name, fromColor: current.stage.color, toColor: lost.color });
    }
    if (data.followUp && data.outcome !== 'REFUSED') {
      const dueAt = new Date(data.followUp.dueAt);
      const task = await tx.task.create({ data: { clientId: id, title: data.followUp.title, dueAt, assigneeId: ownerId, createdById: actor.id } });
      await logActivity(tx, id, actor.id, 'TASK_CREATED', task.title, { taskId: task.id, dueAt: dueAt.toISOString() });
    }

    await tx.client.update({ where: { id }, data: update });
    await audit(tx, { userId: actor.id, action: 'client.contact', entity: 'Client', entityId: id, data: { outcome: data.outcome, text: data.text }, ip: actor.ip });
    return activity;
  }, TX_OPTIONS);
}

export async function deleteClient(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const c = await tx.client.findFirst({ where: { id, deletedAt: null } });
    if (!c) throw notFound();
    await tx.client.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, { userId: actor.id, action: 'client.delete', entity: 'Client', entityId: id, data: { name: c.name, phone: c.phone }, ip: actor.ip });
  });
}

/** Каттоодо номер терилгенде: мындай кардар барбы (кайталанбашы үчүн) */
export async function checkPhone(phone: string) {
  const dup = await findDuplicate(prisma, phone);
  return dup ? { exists: true, name: dup.name, owner: dup.owner?.name ?? null } : { exists: false };
}

// ───────────── Сатып алуулар ─────────────

export async function addPurchase(clientId: string, data: z.infer<typeof purchaseInputSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const current = await getVisibleClient(tx, clientId, actor);
    assertCanWork(actor, current);
    const sellerId = current.ownerId ?? actor.id;
    const purchase = await insertPurchase(tx, clientId, sellerId, data, actor.id);

    // Кардар азырынча "сатылды" этабында болбосо — биринчи WON этапка өткөрөбүз
    if (current.stage.kind !== 'WON') {
      // Кардар турган воронканын «Сатылды» этабы
      const won = await tx.pipelineStage.findFirst({ where: { pipelineId: current.stage.pipelineId, kind: 'WON', isActive: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
      if (won) {
        await tx.client.update({
          where: { id: clientId },
          data: { stageId: won.id, stageChangedAt: new Date(), wonAt: current.wonAt ?? new Date(), lostReason: null, ownerId: sellerId },
        });
        await logActivity(tx, clientId, actor.id, 'STAGE_CHANGED', null, { from: current.stage.name, to: won.name, fromColor: current.stage.color, toColor: won.color });
      }
    }
    await audit(tx, { userId: actor.id, action: 'purchase.create', entity: 'Purchase', entityId: purchase.id, data: { clientId, product: data.product, amount: data.amount }, ip: actor.ip });
    return purchase;
  }, TX_OPTIONS);
}

export async function deletePurchase(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const p = await tx.purchase.findUnique({ where: { id } });
    if (!p) throw notFound();
    await tx.purchase.delete({ where: { id } });
    await audit(tx, { userId: actor.id, action: 'purchase.delete', entity: 'Purchase', entityId: id, data: { clientId: p.clientId, product: p.product, amount: p.amount }, ip: actor.ip });
  });
}
