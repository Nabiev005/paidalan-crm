import type { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../utils/prisma';
import type { Actor } from '../utils/actor';
import { resolveRange } from '../utils/dateRange';
import type { purchaseListSchema } from '../validators/client.validator';

/** Сатуучу өз сатууларын гана көрөт */
function purchaseScope(actor: Actor): Prisma.PurchaseWhereInput {
  return actor.role === 'ADMIN' ? {} : { sellerId: actor.id };
}

function buildWhere(query: z.infer<typeof purchaseListSchema>, actor: Actor): Prisma.PurchaseWhereInput {
  const and: Prisma.PurchaseWhereInput[] = [purchaseScope(actor), { client: { deletedAt: null } }];
  if (query.preset) {
    const r = resolveRange(query.preset, query.from, query.to);
    and.push({ purchasedAt: { gte: r.start, lt: r.end } });
  }
  if (query.sellerId) and.push({ sellerId: query.sellerId });
  if (query.sourceId) and.push({ client: { sourceId: query.sourceId } });
  if (query.q) {
    const digits = query.q.replace(/\D/g, '').replace(/^(996|0)/, '');
    const or: Prisma.PurchaseWhereInput[] = [
      { product: { contains: query.q, mode: 'insensitive' } },
      { client: { name: { contains: query.q, mode: 'insensitive' } } },
    ];
    if (digits.length >= 3) or.push({ client: { phone: { contains: digits } } });
    and.push({ OR: or });
  }
  return { AND: and };
}

const include = {
  client: {
    select: {
      id: true,
      name: true,
      phone: true,
      source: { select: { id: true, name: true, color: true } },
      _count: { select: { purchases: true } },
    },
  },
  seller: { select: { id: true, name: true } },
} satisfies Prisma.PurchaseInclude;

/** «Сатып алгандар» барагы: ар бир сатып алуу кардары менен */
export async function listPurchases(query: z.infer<typeof purchaseListSchema>, actor: Actor) {
  const where = buildWhere(query, actor);
  const [items, total, agg, clients] = await Promise.all([
    prisma.purchase.findMany({ where, include, orderBy: { purchasedAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.purchase.count({ where }),
    prisma.purchase.aggregate({ where, _sum: { amount: true }, _avg: { amount: true } }),
    prisma.purchase.groupBy({ by: ['clientId'], where }),
  ]);
  return {
    items,
    total,
    page: query.page,
    pageSize: query.pageSize,
    summary: {
      count: total,
      revenue: agg._sum.amount ?? 0,
      average: Math.round(agg._avg.amount ?? 0),
      clients: clients.length,
      repeatClients: items.filter((p) => p.client._count.purchases > 1).length,
    },
  };
}

export async function exportPurchases(query: z.infer<typeof purchaseListSchema>, actor: Actor) {
  return prisma.purchase.findMany({ where: buildWhere(query, actor), include, orderBy: { purchasedAt: 'desc' }, take: 20000 });
}
