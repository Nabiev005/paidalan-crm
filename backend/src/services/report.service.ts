import type { Prisma } from '@prisma/client';
import { prisma } from '../utils/prisma';
import type { Actor } from '../utils/actor';
import {
  listDayKeys,
  listMonthKeys,
  localDateKey,
  localMonthKey,
  previousRange,
  TZ_OFFSET_MINUTES,
  type DateRange,
  type RangePreset,
} from '../utils/dateRange';
import { isCash } from '../utils/payment';
import { bucketize, changePercent, conversion } from '../utils/stats';

export type Granularity = 'hour' | 'day' | 'month';

/** Бир күндүк мөөнөт — саат боюнча, жылдык — ай боюнча, калганы — күн боюнча */
export function granularityFor(preset: RangePreset, range: DateRange): Granularity {
  const days = (range.end.getTime() - range.start.getTime()) / 86_400_000;
  if (days <= 1) return 'hour';
  if (preset === 'year' || days > 120) return 'month';
  return 'day';
}

function localHourKey(d: Date) {
  const h = new Date(d.getTime() + TZ_OFFSET_MINUTES * 60_000).getUTCHours();
  return String(h).padStart(2, '0');
}

function bucketKeys(g: Granularity, range: DateRange) {
  if (g === 'hour') return Array.from({ length: 24 }, (_, h) => String(h).padStart(2, '0'));
  return g === 'month' ? listMonthKeys(range) : listDayKeys(range);
}

const keyFn = (g: Granularity) => (g === 'hour' ? localHourKey : g === 'month' ? localMonthKey : localDateKey);

interface Scope {
  client: Prisma.ClientWhereInput;
  purchase: Prisma.PurchaseWhereInput;
  task: Prisma.TaskWhereInput;
}

/** Отчет беттериндеги чыпкалар (админ сактаган же колдонуучу тандаган) */
export interface ReportFilters {
  pipelineId?: string | null;
  sourceId?: string | null;
  ownerId?: string | null;
}

/** Админ — бардык маалымат; сатуучу — өзүнүкү гана. Чыпкалар үстүнөн кошулат */
function scopeOf(actor: Actor, filters: ReportFilters = {}): Scope {
  const c: Prisma.ClientWhereInput = {};
  if (filters.sourceId) c.sourceId = filters.sourceId;
  if (filters.pipelineId) c.stage = { pipelineId: filters.pipelineId };
  if (actor.role === 'ADMIN') {
    if (filters.ownerId) c.ownerId = filters.ownerId === 'none' ? null : filters.ownerId;
    return { client: c, purchase: { client: c, ...(filters.ownerId && filters.ownerId !== 'none' ? { sellerId: filters.ownerId } : {}) }, task: { client: c } };
  }
  return { client: { ...c, ownerId: actor.id }, purchase: { sellerId: actor.id, client: c }, task: { assigneeId: actor.id, client: c } };
}

const inRange = (r: DateRange) => ({ gte: r.start, lt: r.end });

async function loadPeriod(range: DateRange, scope: Scope) {
  const [clients, purchases] = await Promise.all([
    prisma.client.findMany({
      where: { AND: [scope.client, { deletedAt: null, createdAt: inRange(range) }] },
      select: { id: true, createdAt: true, ownerId: true, createdById: true, sourceId: true, wonAt: true, stage: { select: { kind: true } } },
    }),
    prisma.purchase.findMany({
      where: { AND: [scope.purchase, { client: { deletedAt: null }, purchasedAt: inRange(range) }] },
      select: { amount: true, purchasedAt: true, sellerId: true, product: true, clientId: true, client: { select: { sourceId: true } } },
    }),
  ]);
  return { clients, purchases };
}

function kpisOf(data: Awaited<ReturnType<typeof loadPeriod>>) {
  const newClients = data.clients.length;
  const won = data.clients.filter((c) => c.wonAt).length;
  const revenue = data.purchases.reduce((s, p) => s + p.amount, 0);
  return { newClients, sales: data.purchases.length, revenue, conversion: conversion(won, newClients), won };
}

function trendOf(g: Granularity, range: DateRange, data: Awaited<ReturnType<typeof loadPeriod>>) {
  const keys = bucketKeys(g, range);
  const k = keyFn(g);
  const clients = bucketize(keys, data.clients, (c) => k(c.createdAt));
  const revenue = bucketize(keys, data.purchases, (p) => k(p.purchasedAt), (p) => p.amount);
  const sales = bucketize(keys, data.purchases, (p) => k(p.purchasedAt));
  return keys.map((key) => ({ key, newClients: clients[key], revenue: revenue[key], sales: sales[key] }));
}

function topProducts(purchases: { product: string; amount: number }[], limit = 5) {
  const map = new Map<string, { product: string; count: number; revenue: number }>();
  for (const p of purchases) {
    const key = p.product.trim();
    const row = map.get(key) ?? { product: key, count: 0, revenue: 0 };
    row.count += 1;
    row.revenue += p.amount;
    map.set(key, row);
  }
  return [...map.values()].sort((a, b) => b.count - a.count || b.revenue - a.revenue).slice(0, limit);
}

async function sourcesOf(data: Awaited<ReturnType<typeof loadPeriod>>) {
  const sources = await prisma.leadSource.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
  return sources
    .map((s) => {
      const leads = data.clients.filter((c) => c.sourceId === s.id);
      const won = leads.filter((c) => c.wonAt).length;
      const revenue = data.purchases.filter((p) => p.client.sourceId === s.id).reduce((sum, p) => sum + p.amount, 0);
      return { id: s.id, name: s.name, color: s.color, leads: leads.length, won, conversion: conversion(won, leads.length), revenue };
    })
    .filter((s) => s.leads > 0 || s.revenue > 0)
    .sort((a, b) => b.leads - a.leads);
}

/**
 * Ар бир активдүү воронканын этаптары жана сандары.
 * Ачык этаптарда — азыркы кардарлар, Сатылды/Баш тартты — ушул мөөнөттө өткөндөр.
 */
async function funnelsOf(range: DateRange, scope: Scope) {
  const [pipelines, open, closed] = await Promise.all([
    prisma.pipeline.findMany({
      where: { isActive: true },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      include: { stages: { where: { isActive: true }, orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] } },
    }),
    prisma.client.groupBy({ by: ['stageId'], where: { AND: [scope.client, { deletedAt: null, stage: { kind: 'OPEN' } }] }, _count: { _all: true } }),
    prisma.client.groupBy({
      by: ['stageId'],
      where: { AND: [scope.client, { deletedAt: null, stage: { kind: { in: ['WON', 'LOST'] } }, stageChangedAt: inRange(range) }] },
      _count: { _all: true },
    }),
  ]);
  const counts = new Map<string, number>([...open, ...closed].map((r) => [r.stageId, r._count._all]));
  return pipelines.map((p) => ({
    id: p.id,
    name: p.name,
    stages: p.stages.map((s) => ({ id: s.id, name: s.name, color: s.color, kind: s.kind, count: counts.get(s.id) ?? 0 })),
  }));
}

// ───────────── Башкы бет ─────────────

export async function dashboard(preset: RangePreset, range: DateRange, actor: Actor, filters: ReportFilters = {}) {
  const scope = scopeOf(actor, filters);
  const g = granularityFor(preset, range);
  const now = new Date();
  const [current, previous, funnels, overdueTasks, upcomingTasks, recent] = await Promise.all([
    loadPeriod(range, scope),
    loadPeriod(previousRange(range), scope),
    funnelsOf(range, scope),
    prisma.task.count({ where: { AND: [scope.task, { doneAt: null, dueAt: { lt: now }, client: { deletedAt: null } }] } }),
    prisma.task.findMany({
      where: { AND: [scope.task, { doneAt: null, client: { deletedAt: null } }] },
      include: { type: true, client: { select: { id: true, name: true, phone: true } }, assignee: { select: { id: true, name: true } } },
      orderBy: { dueAt: 'asc' },
      take: 6,
    }),
    prisma.client.findMany({
      where: { AND: [scope.client, { deletedAt: null }] },
      include: {
        stage: { select: { id: true, name: true, color: true, kind: true } },
        source: { select: { id: true, name: true, color: true } },
        owner: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: 8,
    }),
  ]);
  const cur = kpisOf(current);
  const prev = kpisOf(previous);
  return {
    granularity: g,
    kpis: {
      newClients: { value: cur.newClients, change: changePercent(cur.newClients, prev.newClients) },
      sales: { value: cur.sales, change: changePercent(cur.sales, prev.sales) },
      revenue: { value: cur.revenue, change: changePercent(cur.revenue, prev.revenue) },
      conversion: { value: cur.conversion, change: Math.round((cur.conversion - prev.conversion) * 10) / 10 },
    },
    trend: trendOf(g, range, current),
    funnels,
    sources: await sourcesOf(current),
    topProducts: topProducts(current.purchases),
    tasks: { overdue: overdueTasks, upcoming: upcomingTasks },
    recent,
  };
}

// ───────────── Анализ (админ) ─────────────

export async function analytics(preset: RangePreset, range: DateRange, filters: ReportFilters = {}) {
  const scope = scopeOf({ id: '', role: 'ADMIN' }, filters);
  const g = granularityFor(preset, range);
  const now = new Date();
  const [data, users, lost, tasksDone, tasksOverdue, openByOwner] = await Promise.all([
    loadPeriod(range, scope),
    prisma.user.findMany({ select: { id: true, name: true, role: true, isActive: true }, orderBy: { name: 'asc' } }),
    prisma.client.findMany({
      where: { AND: [scope.client, { deletedAt: null, stage: { kind: 'LOST' }, stageChangedAt: inRange(range) }] },
      select: { ownerId: true, lostReason: true },
    }),
    prisma.task.groupBy({ by: ['assigneeId'], where: { AND: [scope.task, { doneAt: inRange(range) }] }, _count: { _all: true } }),
    prisma.task.groupBy({ by: ['assigneeId'], where: { AND: [scope.task, { doneAt: null, dueAt: { lt: now }, client: { deletedAt: null } }] }, _count: { _all: true } }),
    prisma.client.groupBy({ by: ['ownerId'], where: { AND: [scope.client, { deletedAt: null, stage: { kind: 'OPEN' } }] }, _count: { _all: true } }),
  ]);

  const countMap = (rows: { _count: { _all: number } }[], key: (r: never) => string | null) =>
    Object.fromEntries(rows.map((r) => [key(r as never) ?? 'none', r._count._all]));
  const done = countMap(tasksDone, (r: { assigneeId: string }) => r.assigneeId);
  const overdue = countMap(tasksOverdue, (r: { assigneeId: string }) => r.assigneeId);
  const open = countMap(openByOwner, (r: { ownerId: string | null }) => r.ownerId);

  const sellers = users
    .filter((u) => u.role !== 'REGISTRAR')
    .map((u) => {
      const assigned = data.clients.filter((c) => c.ownerId === u.id);
      const won = assigned.filter((c) => c.wonAt).length;
      const sales = data.purchases.filter((p) => p.sellerId === u.id);
      const revenue = sales.reduce((s, p) => s + p.amount, 0);
      return {
        id: u.id,
        name: u.name,
        role: u.role,
        isActive: u.isActive,
        newClients: assigned.length,
        won,
        lost: lost.filter((l) => l.ownerId === u.id).length,
        conversion: conversion(won, assigned.length),
        sales: sales.length,
        revenue,
        averageCheck: sales.length ? Math.round(revenue / sales.length) : 0,
        openClients: open[u.id] ?? 0,
        tasksDone: done[u.id] ?? 0,
        tasksOverdue: overdue[u.id] ?? 0,
      };
    })
    // Сатуучулар ар дайым; админ — сатуу менен алектенсе гана
    .filter((s) => (s.role === 'SELLER' && s.isActive) || s.newClients || s.sales || s.openClients)
    .sort((a, b) => b.revenue - a.revenue || b.won - a.won);

  const registrars = users
    .map((u) => {
      const created = data.clients.filter((c) => c.createdById === u.id);
      const won = created.filter((c) => c.wonAt).length;
      return { id: u.id, name: u.name, role: u.role, registered: created.length, won, conversion: conversion(won, created.length) };
    })
    .filter((r) => r.registered > 0)
    .sort((a, b) => b.registered - a.registered);

  const reasons = new Map<string, number>();
  for (const l of lost) {
    const key = (l.lostReason ?? '—').trim() || '—';
    reasons.set(key, (reasons.get(key) ?? 0) + 1);
  }

  const k = kpisOf(data);
  return {
    granularity: g,
    summary: { ...k, lost: lost.length, unassigned: open.none ?? 0, averageCheck: k.sales ? Math.round(k.revenue / k.sales) : 0 },
    trend: trendOf(g, range, data),
    sellers,
    sources: await sourcesOf(data),
    registrars,
    lostReasons: [...reasons.entries()].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count).slice(0, 8),
    topProducts: topProducts(data.purchases, 10),
  };
}

// ───────────── Эсеп (бир барактык, басып чыгарууга ылайыктуу) ─────────────

/** Тандалган мезгилдин толук эсеби: акча, база, касса жана кызматкерлер */
export async function summary(preset: RangePreset, range: DateRange) {
  const base = await analytics(preset, range);
  const prev = previousRange(range);
  const [purchases, previous, contacts, contactsByUser, lost, shifts, movements] = await Promise.all([
    prisma.purchase.findMany({ where: { client: { deletedAt: null }, purchasedAt: inRange(range) }, select: { amount: true, paymentMethod: true } }),
    loadPeriod(prev, { client: {}, purchase: {}, task: {} }),
    prisma.activity.groupBy({ by: ['outcome'], where: { type: 'CONTACT', createdAt: inRange(range), client: { deletedAt: null } }, _count: { _all: true } }),
    prisma.activity.groupBy({ by: ['userId'], where: { type: 'CONTACT', createdAt: inRange(range), client: { deletedAt: null } }, _count: { _all: true } }),
    prisma.client.count({ where: { deletedAt: null, stage: { kind: 'LOST' }, stageChangedAt: inRange(prev) } }),
    prisma.cashShift.findMany({
      where: { closedAt: inRange(range) },
      orderBy: { closedAt: 'desc' },
      select: { id: true, number: true, openedAt: true, closedAt: true, openingCash: true, expectedCash: true, countedCash: true, closeNote: true, openedBy: { select: { name: true } }, closedBy: { select: { name: true } } },
    }),
    prisma.cashMovement.groupBy({ by: ['kind'], where: { deletedAt: null, createdAt: inRange(range) }, _sum: { amount: true } }),
  ]);

  const payments = new Map<string, { method: string | null; cash: boolean; count: number; amount: number }>();
  for (const p of purchases) {
    const cash = isCash(p.paymentMethod);
    // «Накталай» жана «Наличные» бир эле төлөм түрү
    const key = cash ? 'cash' : (p.paymentMethod ?? '');
    const row = payments.get(key) ?? { method: p.paymentMethod, cash, count: 0, amount: 0 };
    row.count += 1;
    row.amount += p.amount;
    payments.set(key, row);
  }
  const before = kpisOf(previous);
  const userContacts = new Map(contactsByUser.map((c) => [c.userId, c._count._all]));
  const moved = (kind: 'INCOME' | 'EXPENSE') => movements.find((m) => m.kind === kind)?._sum.amount ?? 0;

  return {
    range: { from: range.start, to: new Date(range.end.getTime() - 1) },
    granularity: base.granularity,
    money: {
      revenue: base.summary.revenue,
      sales: base.summary.sales,
      // Эсепте тыйын көрсөтүлбөйт
      average: Math.round(base.summary.averageCheck / 100) * 100,
      revenueChange: changePercent(base.summary.revenue, before.revenue),
      salesChange: changePercent(base.summary.sales, before.sales),
      payments: [...payments.values()].sort((a, b) => b.amount - a.amount),
    },
    base: {
      newClients: base.summary.newClients,
      newClientsChange: changePercent(base.summary.newClients, before.newClients),
      lost: base.summary.lost,
      lostChange: changePercent(base.summary.lost, lost),
      contacts: Object.fromEntries(contacts.map((c) => [c.outcome, c._count._all])) as Record<string, number>,
      lostReasons: base.lostReasons,
    },
    cash: {
      shifts: shifts.map((s) => ({ ...s, difference: (s.countedCash ?? 0) - (s.expectedCash ?? 0) })),
      income: moved('INCOME'),
      expense: moved('EXPENSE'),
    },
    sellers: base.sellers.map((s) => ({ id: s.id, name: s.name, contacts: userContacts.get(s.id) ?? 0, newClients: s.newClients, sales: s.sales, lost: s.lost, revenue: s.revenue })),
    trend: base.trend,
    topProducts: base.topProducts,
  };
}
