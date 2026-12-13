import { prisma } from '../utils/prisma';
import { addDays, startOfLocalDay } from '../utils/dateRange';
import type { Actor } from '../utils/actor';

/** Задача мөөнөтүнөн канча мүнөт мурун эскертүү келет */
export const REMIND_BEFORE_MIN = 15;
const LOOKBACK_DAYS = 7;

export type NotificationKind = 'task_overdue' | 'task_due' | 'task_assigned' | 'client_assigned' | 'client_unassigned';

export interface NotificationItem {
  /** Туруктуу ачкыч: frontend көргөн / көрө электигин ушул аркылуу эсептейт */
  id: string;
  kind: NotificationKind;
  /** Эскертүү качан «жаңы» болуп чыгат. null — тизмеде гана көрүнөт, белги (badge) кошпойт */
  notifyAt: string | null;
  at: string;
  clientId: string;
  clientName: string;
  title?: string;
  by?: string | null;
}

type TaskRow = { id: string; title: string; dueAt: Date; createdAt: Date; clientId: string; client: { name: string }; createdBy: { id: string; name: string } };

/** Задачалардан эскертүүлөрдү түзөт (таза функция — тест үчүн). */
export function taskNotifications(tasks: TaskRow[], userId: string, now: Date): NotificationItem[] {
  const out: NotificationItem[] = [];
  const endOfDay = addDays(startOfLocalDay(now), 1);
  const lookback = addDays(now, -LOOKBACK_DAYS);
  for (const t of tasks) {
    const base = { clientId: t.clientId, clientName: t.client.name, title: t.title };
    if (t.dueAt < now) {
      out.push({ ...base, id: `overdue:${t.id}`, kind: 'task_overdue', at: t.dueAt.toISOString(), notifyAt: t.dueAt.toISOString() });
    } else if (t.dueAt < endOfDay) {
      const remindAt = new Date(t.dueAt.getTime() - REMIND_BEFORE_MIN * 60_000);
      out.push({ ...base, id: `due:${t.id}`, kind: 'task_due', at: t.dueAt.toISOString(), notifyAt: remindAt <= now ? remindAt.toISOString() : null });
    }
    if (t.createdBy.id !== userId && t.createdAt >= lookback) {
      out.push({ ...base, id: `assigned:${t.id}`, kind: 'task_assigned', at: t.createdAt.toISOString(), notifyAt: t.createdAt.toISOString(), by: t.createdBy.name });
    }
  }
  return out;
}

export async function listNotifications(actor: Actor, now: Date = new Date()) {
  if (actor.role === 'REGISTRAR') return { items: [] as NotificationItem[], counts: { overdue: 0, today: 0 } };
  const lookback = addDays(now, -LOOKBACK_DAYS);
  const endOfDay = addDays(startOfLocalDay(now), 1);

  const [tasks, assigned, unassigned] = await Promise.all([
    prisma.task.findMany({
      where: {
        assigneeId: actor.id,
        doneAt: null,
        client: { deletedAt: null },
        OR: [{ dueAt: { lt: endOfDay } }, { createdAt: { gte: lookback }, createdById: { not: actor.id } }],
      },
      select: { id: true, title: true, dueAt: true, createdAt: true, clientId: true, client: { select: { name: true } }, createdBy: { select: { id: true, name: true } } },
      orderBy: { dueAt: 'asc' },
      take: 200,
    }),
    // Башка бирөө мага бекиткен (же автоматтык бөлүштүрүүдө мага түшкөн) кардарлар
    prisma.activity.findMany({
      where: {
        type: { in: ['ASSIGNED', 'CREATED'] },
        createdAt: { gte: lookback },
        OR: [{ userId: null }, { userId: { not: actor.id } }],
        client: { ownerId: actor.id, deletedAt: null },
      },
      select: { id: true, type: true, createdAt: true, clientId: true, client: { select: { name: true } }, user: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    }),
    actor.role === 'ADMIN'
      ? prisma.client.findMany({
          where: { ownerId: null, deletedAt: null, stage: { kind: 'OPEN' }, createdAt: { gte: lookback } },
          select: { id: true, name: true, createdAt: true, createdBy: { select: { name: true } } },
          orderBy: { createdAt: 'desc' },
          take: 50,
        })
      : Promise.resolve([]),
  ]);

  const items: NotificationItem[] = [
    ...taskNotifications(tasks, actor.id, now),
    ...assigned.map((a) => ({
      id: `client:${a.id}`,
      kind: 'client_assigned' as const,
      at: a.createdAt.toISOString(),
      notifyAt: a.createdAt.toISOString(),
      clientId: a.clientId,
      clientName: a.client.name,
      by: a.user?.name ?? null,
    })),
    ...unassigned.map((c) => ({
      id: `unassigned:${c.id}`,
      kind: 'client_unassigned' as const,
      at: c.createdAt.toISOString(),
      notifyAt: c.createdAt.toISOString(),
      clientId: c.id,
      clientName: c.name,
      by: c.createdBy?.name ?? null,
    })),
  ];
  // Мөөнөтү өткөндөр жана бүгүнкүлөр — жогоруда, калгандары жаңысы биринчи
  const rank = (i: NotificationItem) => (i.kind === 'task_overdue' ? 0 : i.kind === 'task_due' ? 1 : 2);
  items.sort((a, b) => rank(a) - rank(b) || (rank(a) < 2 ? a.at.localeCompare(b.at) : b.at.localeCompare(a.at)));

  return {
    items: items.slice(0, 60),
    counts: {
      overdue: items.filter((i) => i.kind === 'task_overdue').length,
      today: items.filter((i) => i.kind === 'task_due').length,
    },
  };
}
