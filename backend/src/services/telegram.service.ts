import { randomBytes } from 'crypto';
import type { Prisma, TelegramRecipient } from '@prisma/client';
import type { z } from 'zod';
import { env } from '../config/env';
import { t, type Lang } from '../i18n';
import { prisma } from '../utils/prisma';
import { audit } from '../utils/audit';
import { AppError, notFound } from '../utils/errors';
import type { Actor } from '../utils/actor';
import { localDateKey, resolveRange } from '../utils/dateRange';
import { shiftTotals } from '../utils/payment';
import { translateName } from '../i18n/names';
import { staffHours } from '../utils/shiftHours';
import { telegram, type TgUpdate } from '../utils/telegram';
import { formatDailyReport, type DailyReport, type ManagerDay } from '../utils/telegramReport';
import type { telegramRecipientSchema } from '../validators/settings.validator';
import { summary } from './report.service';
import { getSettings } from './settings.service';

const codeOf = (e: unknown) => (e instanceof AppError ? e.code : 'common.internal');

// ───────────── Алуучулар (админ) ─────────────

export async function overview() {
  const recipients = await prisma.telegramRecipient.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'asc' } });
  let bot: string | null = null;
  let error: string | null = null;
  if (env.TELEGRAM_BOT_TOKEN) {
    try {
      bot = (await telegram<{ username: string }>('getMe')).username;
    } catch (e) {
      error = codeOf(e);
    }
  }
  return {
    configured: !!env.TELEGRAM_BOT_TOKEN,
    bot,
    error,
    recipients: recipients.map((r) => ({
      id: r.id,
      name: r.name,
      lang: r.lang,
      linked: !!r.chatId,
      telegramName: r.telegramName,
      link: bot && r.linkCode ? `https://t.me/${bot}?start=${r.linkCode}` : null,
      lastSentAt: r.lastSentAt,
      lastError: r.lastError,
    })),
  };
}

export async function createRecipient(data: z.infer<typeof telegramRecipientSchema>, actor: Actor) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new AppError(400, 'telegram.notConfigured');
  return prisma.$transaction(async (tx) => {
    const r = await tx.telegramRecipient.create({ data: { ...data, linkCode: randomBytes(18).toString('base64url') } });
    await audit(tx, { userId: actor.id, action: 'telegram.add', entity: 'TelegramRecipient', entityId: r.id, data: { name: r.name }, ip: actor.ip });
    return { id: r.id };
  });
}

export async function deleteRecipient(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const r = await tx.telegramRecipient.findFirst({ where: { id, deletedAt: null } });
    if (!r) throw notFound();
    await tx.telegramRecipient.update({ where: { id }, data: { deletedAt: new Date(), linkCode: null } });
    await audit(tx, { userId: actor.id, action: 'telegram.remove', entity: 'TelegramRecipient', entityId: id, data: { name: r.name }, ip: actor.ip });
  });
}

/** Шилтеме менен кирип, Start баскан адамды байлайт. Коду жок же бөтөн билдирүүлөргө бот жооп бербейт */
async function linkFrom(update: TgUpdate): Promise<boolean> {
  const msg = update.message;
  const code = msg?.text?.match(/^\/start ([\w-]{10,64})$/)?.[1];
  if (!msg || !code || msg.chat.type !== 'private') return false;
  const chatId = String(msg.chat.id);
  const full = [msg.from?.first_name, msg.from?.last_name].filter(Boolean).join(' ');
  const telegramName = `${full}${msg.from?.username ? ` (@${msg.from.username})` : ''}`.trim().slice(0, 120) || null;

  const linked = await prisma.$transaction(async (tx) => {
    const r = await tx.telegramRecipient.findFirst({ where: { linkCode: code, deletedAt: null } });
    if (!r) return null;
    const { count } = await tx.telegramRecipient.updateMany({ where: { id: r.id, linkCode: code }, data: { chatId, telegramName, linkCode: null, linkedAt: new Date(), lastError: null } });
    if (!count) return null;
    // Ошол эле адам мурун да байланган болсо, отчёт эки жолу келбеши үчүн эскиси өчөт
    await tx.telegramRecipient.updateMany({ where: { chatId, deletedAt: null, id: { not: r.id } }, data: { deletedAt: new Date() } });
    await audit(tx, { action: 'telegram.link', entity: 'TelegramRecipient', entityId: r.id, data: { name: r.name, telegramName } });
    return r;
  });
  if (!linked) return false;
  await telegram('sendMessage', { chat_id: chatId, text: t(linked.lang as Lang, 'tg.linked') }).catch(() => undefined);
  return true;
}

/** Ботко келген билдирүүлөрдү окуп, күтүп турган адамдарды байлайт */
export async function syncLinks(): Promise<number> {
  let linked = 0;
  let offset: number | undefined;
  for (let page = 0; page < 10; page++) {
    const updates = await telegram<TgUpdate[]>('getUpdates', { limit: 100, timeout: 0, allowed_updates: ['message'], ...(offset ? { offset } : {}) });
    if (!updates.length) break;
    for (const u of updates) if (await linkFrom(u)) linked += 1;
    // Кийинки сурам ушуларды окулган деп белгилейт
    offset = updates[updates.length - 1].update_id + 1;
  }
  return linked;
}

// ───────────── Отчёт ─────────────

export async function collectDaily(now = new Date()): Promise<DailyReport> {
  const range = resolveRange('today', undefined, undefined, now);
  const inDay = { gte: range.start, lt: range.end };
  const [settings, newClients, purchases, stages, shifts, sellers, reasons, contacts] = await Promise.all([
    getSettings(),
    prisma.client.count({ where: { deletedAt: null, createdAt: inDay } }),
    prisma.purchase.findMany({
      where: { purchasedAt: inDay, client: { deletedAt: null } },
      select: { amount: true, paymentMethod: true, seller: { select: { id: true, name: true } } },
    }),
    summary(range),
    prisma.cashShift.findMany({
      where: { OR: [{ openedAt: inDay }, { closedAt: null, openedAt: { lt: range.start } }] },
      select: { openedAt: true, closedAt: true, openedBy: { select: { id: true, name: true } } },
    }),
    prisma.user.findMany({ where: { role: 'SELLER', isActive: true }, select: { id: true, name: true } }),
    prisma.client.groupBy({
      by: ['lostReason'],
      where: { deletedAt: null, stageChangedAt: inDay, stage: { kind: 'LOST', isActive: true, pipeline: { isActive: true } } },
      _count: { _all: true },
    }),
    prisma.activity.groupBy({ by: ['outcome'], where: { type: 'CONTACT', createdAt: inDay, client: { deletedAt: null } }, _count: { _all: true } }),
  ]);

  const managers = new Map<string, ManagerDay>();
  const row = (u: { id: string; name: string }) => {
    const m = managers.get(u.id) ?? { name: u.name, sales: 0, amount: 0, minutes: null, open: false, openSince: null };
    managers.set(u.id, m);
    return m;
  };
  sellers.forEach(row);
  for (const p of purchases) {
    const m = row(p.seller);
    m.sales += 1;
    m.amount += p.amount;
  }
  for (const h of staffHours(shifts.filter((s) => s.openedAt >= range.start), now)) {
    const m = row(h);
    m.minutes = h.minutes;
    m.open = h.working;
  }
  // Кечээ эле жабылбай калган смена: сааты иштеген убакыт эмес, ошондуктан саналбайт
  for (const s of shifts.filter((x) => x.openedAt < range.start)) row(s.openedBy).openSince = s.openedAt;

  // Бир эле себеп базада эки тилде жазылышы мүмкүн
  const lostReasons = new Map<string | null, number>();
  for (const x of reasons) {
    const key = x.lostReason?.trim() ? translateName('ky', x.lostReason.trim()) : null;
    lostReasons.set(key, (lostReasons.get(key) ?? 0) + x._count._all);
  }
  const contactCount = { NO_ANSWER: 0, CALL_LATER: 0, THINKING: 0, WILL_COME: 0, REFUSED: 0 };
  for (const x of contacts) if (x.outcome) contactCount[x.outcome] = x._count._all;

  const totals = shiftTotals(0, purchases, []);
  return {
    company: settings.companyName,
    date: now,
    newClients,
    sales: totals.sales,
    amount: totals.salesAmount,
    cash: totals.cashSales,
    nonCash: totals.nonCashSales,
    unknown: totals.unknownSales,
    lost: stages.totals.LOST,
    lostReasons: [...lostReasons].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count),
    states: { NEW: stages.totals.NEW, WORK: stages.totals.WORK, PROCESS: stages.totals.PROCESS },
    pipelines: stages.pipelines,
    contacts: contactCount,
    managers: [...managers.values()].sort((a, b) => b.amount - a.amount || (b.minutes ?? -1) - (a.minutes ?? -1) || a.name.localeCompare(b.name)),
  };
}

const deliver = (r: Pick<TelegramRecipient, 'chatId' | 'lang'>, report: DailyReport) =>
  telegram('sendMessage', { chat_id: r.chatId, text: formatDailyReport(r.lang as Lang, report), parse_mode: 'HTML' });

/** Админ «Азыр жөнөтүү» басканда: күнүмдүк отчётко таасир этпейт */
export async function sendNow(id: string, actor: Actor) {
  const r = await prisma.telegramRecipient.findFirst({ where: { id, deletedAt: null } });
  if (!r) throw notFound();
  if (!r.chatId) throw new AppError(400, 'telegram.notLinked');
  try {
    await deliver(r, await collectDaily());
  } catch (e) {
    await prisma.telegramRecipient.update({ where: { id }, data: { lastError: codeOf(e) } });
    throw e;
  }
  await prisma.$transaction(async (tx) => {
    await tx.telegramRecipient.update({ where: { id }, data: { lastSentAt: new Date(), lastError: null } });
    await audit(tx, { userId: actor.id, action: 'telegram.send', entity: 'TelegramRecipient', entityId: id, data: { name: r.name }, ip: actor.ip });
  });
}

/**
 * Күнүмдүк отчёт (Vercel Schedules, 21:00 Бишкек). Vercel бир эле ишти эки жолу чакырышы мүмкүн,
 * ошондуктан күн адегенде `lastReportDay`'ге жазылат. Жөнөтүлбөй калса, кайра бошотулат.
 */
export async function sendDaily(now = new Date()) {
  if (!env.TELEGRAM_BOT_TOKEN) return { sent: 0, failed: 0 };
  await syncLinks().catch((e) => console.error('Telegram байланыштары окулган жок:', codeOf(e)));
  const day = localDateKey(now);
  const due = { deletedAt: null, chatId: { not: null }, OR: [{ lastReportDay: null }, { lastReportDay: { not: day } }] } satisfies Prisma.TelegramRecipientWhereInput;
  const recipients = await prisma.telegramRecipient.findMany({ where: due });
  if (!recipients.length) return { sent: 0, failed: 0 };
  const report = await collectDaily(now);
  let sent = 0;
  let failed = 0;
  for (const r of recipients) {
    const { count } = await prisma.telegramRecipient.updateMany({ where: { id: r.id, ...due }, data: { lastReportDay: day } });
    if (!count) continue;
    try {
      await deliver(r, report);
    } catch (e) {
      failed += 1;
      await prisma.telegramRecipient.update({ where: { id: r.id }, data: { lastReportDay: r.lastReportDay, lastError: codeOf(e) } });
      continue;
    }
    sent += 1;
    await prisma.$transaction(async (tx) => {
      await tx.telegramRecipient.update({ where: { id: r.id }, data: { lastSentAt: new Date(), lastError: null } });
      await audit(tx, { action: 'telegram.daily', entity: 'TelegramRecipient', entityId: r.id, data: { name: r.name, day } });
    });
  }
  return { sent, failed };
}
