import type { ContactOutcome, Prisma, StageKind } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../utils/prisma';
import type { Actor } from '../utils/actor';
import { clientScope } from '../config/permissions';
import { resolveRange } from '../utils/dateRange';
import { scopeWhere, searchWhere } from './client.service';
import type { baseListSchema, journalSchema } from '../validators/base.validator';

/**
 * База: ар бир кардар менен эмне болгону.
 * Абал эки жерден чыгат: жабык кадам (сатылды / баш тартты) же акыркы сүйлөшүүнүн жыйынтыгы.
 */
export type BaseStatus = 'NONE' | 'NO_ANSWER' | 'THINKING' | 'CALL_LATER' | 'WILL_COME' | 'REFUSED' | 'SOLD';

export function baseStatus(kind: StageKind, lastOutcome: ContactOutcome | null): BaseStatus {
  if (kind === 'WON') return 'SOLD';
  if (kind === 'LOST') return 'REFUSED';
  if (!lastOutcome) return 'NONE';
  // Кадамы ачык, бирок акыркы жыйынтык «баш тартты»: кайра байланышуу керек
  return lastOutcome === 'REFUSED' ? 'CALL_LATER' : lastOutcome;
}

/** baseStatus'тун базадагы шарты */
function statusWhere(status: BaseStatus): Prisma.ClientWhereInput {
  if (status === 'SOLD') return { stage: { kind: 'WON' } };
  if (status === 'REFUSED') return { stage: { kind: 'LOST' } };
  if (status === 'NONE') return { stage: { kind: 'OPEN' }, lastOutcome: null };
  if (status === 'CALL_LATER') return { stage: { kind: 'OPEN' }, lastOutcome: { in: ['CALL_LATER', 'REFUSED'] } };
  return { stage: { kind: 'OPEN' }, lastOutcome: status };
}

const person = { select: { id: true, name: true } } as const;

const include = {
  stage: { select: { id: true, name: true, color: true, kind: true, pipelineId: true } },
  source: { select: { id: true, name: true, color: true } },
  owner: person,
  activities: { where: { type: 'CONTACT' }, orderBy: { createdAt: 'desc' }, take: 1, select: { text: true, outcome: true, createdAt: true, user: person } },
  purchases: { orderBy: { purchasedAt: 'desc' }, select: { product: true, amount: true, purchasedAt: true } },
  _count: { select: { activities: { where: { type: 'CONTACT' } } } },
} satisfies Prisma.ClientInclude;

type Row = Prisma.ClientGetPayload<{ include: typeof include }>;

function present(c: Row) {
  return {
    id: c.id,
    name: c.name,
    phone: c.phone,
    status: baseStatus(c.stage.kind, c.lastOutcome),
    stage: c.stage,
    source: c.source,
    owner: c.owner,
    note: c.note,
    lostReason: c.lostReason,
    createdAt: c.createdAt,
    contactCount: c._count.activities,
    lastContact: c.activities[0] ?? null,
    lastPurchase: c.purchases[0] ?? null,
    purchaseTotal: c.purchases.reduce((s, p) => s + p.amount, 0),
  };
}

function baseWhere(query: z.infer<typeof baseListSchema>, actor: Actor): Prisma.ClientWhereInput[] {
  const and: Prisma.ClientWhereInput[] = [{ deletedAt: null }, scopeWhere(clientScope(actor)), searchWhere(query.q)];
  if (query.ownerId) and.push({ ownerId: query.ownerId === 'none' ? null : query.ownerId });
  if (query.sourceId) and.push({ sourceId: query.sourceId });
  return and;
}

const orderBy: Prisma.ClientOrderByWithRelationInput[] = [{ lastContactAt: { sort: 'desc', nulls: 'last' } }, { stageChangedAt: 'desc' }, { id: 'asc' }];

export async function listBase(query: z.infer<typeof baseListSchema>, actor: Actor) {
  const and = baseWhere(query, actor);
  const where: Prisma.ClientWhereInput = { AND: query.status ? [...and, statusWhere(query.status)] : and };
  const [items, total, all] = await Promise.all([
    prisma.client.findMany({ where, include, orderBy, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.client.count({ where }),
    prisma.client.findMany({ where: { AND: and }, select: { lastOutcome: true, stage: { select: { kind: true } } } }),
  ]);
  const counts: Record<BaseStatus, number> = { NONE: 0, NO_ANSWER: 0, THINKING: 0, CALL_LATER: 0, WILL_COME: 0, REFUSED: 0, SOLD: 0 };
  for (const c of all) counts[baseStatus(c.stage.kind, c.lastOutcome)] += 1;
  return { items: items.map(present), total, page: query.page, pageSize: query.pageSize, counts };
}

export async function exportRows(query: z.infer<typeof baseListSchema>, actor: Actor) {
  const and = baseWhere(query, actor);
  if (query.status) and.push(statusWhere(query.status));
  return (await prisma.client.findMany({ where: { AND: and }, include, orderBy, take: 20000 })).map(present);
}

/** Базада болгон окуялар убакыт боюнча: ким, качан, эмне деди */
export async function journal(query: z.infer<typeof journalSchema>, actor: Actor) {
  const range = resolveRange(query.preset, query.from, query.to);
  const client: Prisma.ClientWhereInput[] = [{ deletedAt: null }, scopeWhere(clientScope(actor)), searchWhere(query.q)];
  const where: Prisma.ActivityWhereInput = {
    createdAt: { gte: range.start, lt: range.end },
    type: query.kind ?? { in: ['CONTACT', 'PURCHASE', 'STAGE_CHANGED', 'NOTE', 'CREATED'] },
    client: { AND: client },
    ...(query.ownerId ? { userId: query.ownerId } : {}),
  };
  const [items, total] = await Promise.all([
    prisma.activity.findMany({
      where,
      include: { user: person, client: { select: { id: true, name: true, phone: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (query.page - 1) * query.pageSize,
      take: query.pageSize,
    }),
    prisma.activity.count({ where }),
  ]);
  return { items, total, page: query.page, pageSize: query.pageSize };
}
