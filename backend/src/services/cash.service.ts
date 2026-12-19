import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../utils/prisma';
import { audit } from '../utils/audit';
import { AppError, forbidden, notFound } from '../utils/errors';
import type { Actor } from '../utils/actor';
import { addDays, startOfLocalDay } from '../utils/dateRange';
import { formatMoney } from '../utils/money';
import { isCash, shiftTotals, type ShiftTotals } from '../utils/payment';
import type { closeShiftSchema, movementSchema, openShiftSchema, shiftListSchema } from '../validators/cash.validator';

type Tx = Prisma.TransactionClient;
const TX = { timeout: 20000, maxWait: 10000 };
const person = { select: { id: true, name: true } } as const;

/**
 * Ачык нөөмөттү кулпулап алат: нөөмөт жабылып жаткан учурда ага сатуу же чыгым кошулуп калбайт.
 */
async function lockOpenShift(tx: Tx): Promise<string | null> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "CashShift" WHERE "closedAt" IS NULL FOR UPDATE`;
  return rows[0]?.id ?? null;
}

/** Бүгүнкү сатуу ачык нөөмөткө түшөт. Өткөн күн менен жазылган сатуу түшпөйт */
export async function linkToOpenShift(tx: Tx, purchasedAt: Date): Promise<string | null> {
  const today = startOfLocalDay(new Date());
  if (purchasedAt < today || purchasedAt >= addDays(today, 1)) return null;
  return lockOpenShift(tx);
}

const detailInclude = {
  openedBy: person,
  closedBy: person,
  movements: { where: { deletedAt: null }, include: { user: person }, orderBy: { createdAt: 'desc' } },
  purchases: {
    select: { id: true, product: true, amount: true, paymentMethod: true, createdAt: true, seller: person, client: person },
    orderBy: { createdAt: 'desc' },
  },
} satisfies Prisma.CashShiftInclude;

type Detail = Prisma.CashShiftGetPayload<{ include: typeof detailInclude }>;

function present({ totals, purchases, ...shift }: Detail) {
  return {
    ...shift,
    purchases: purchases.map((p) => ({ ...p, isCash: isCash(p.paymentMethod) })),
    // Жабылган нөөмөттүн эсеби жабылган учурдагыдай калат
    totals: (totals as unknown as ShiftTotals | null) ?? shiftTotals(shift.openingCash, purchases, shift.movements),
    difference: shift.countedCash !== null && shift.expectedCash !== null ? shift.countedCash - shift.expectedCash : null,
  };
}

/** Ачык нөөмөт жана мурунку нөөмөттө калган акча (жаңысын ачканда сунушталат) */
export async function current() {
  const [shift, last] = await Promise.all([
    prisma.cashShift.findFirst({ where: { closedAt: null }, include: detailInclude }),
    prisma.cashShift.findFirst({ where: { closedAt: { not: null } }, orderBy: { closedAt: 'desc' }, select: { countedCash: true } }),
  ]);
  return { shift: shift ? present(shift) : null, lastCash: last?.countedCash ?? null };
}

/** Админ бардык нөөмөттөрдү, сатуучу өзү ачкан же жапкандарын көрөт */
function shiftScope(actor: Actor): Prisma.CashShiftWhereInput {
  return actor.role === 'ADMIN' ? {} : { OR: [{ openedById: actor.id }, { closedById: actor.id }] };
}

export async function listShifts(query: z.infer<typeof shiftListSchema>, actor: Actor) {
  const where: Prisma.CashShiftWhereInput = { AND: [{ closedAt: { not: null } }, shiftScope(actor)] };
  const [items, total] = await Promise.all([
    prisma.cashShift.findMany({ where, include: { openedBy: person, closedBy: person }, orderBy: { openedAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.cashShift.count({ where }),
  ]);
  return { items: items.map((s) => ({ ...s, difference: (s.countedCash ?? 0) - (s.expectedCash ?? 0) })), total, page: query.page, pageSize: query.pageSize };
}

export async function getShift(id: string, actor: Actor) {
  const shift = await prisma.cashShift.findFirst({ where: { AND: [{ id }, { OR: [{ closedAt: null }, shiftScope(actor)] }] }, include: detailInclude });
  if (!shift) throw notFound();
  return present(shift);
}

export async function openShift(data: z.infer<typeof openShiftSchema>, actor: Actor) {
  try {
    return await prisma.$transaction(async (tx) => {
      if (await lockOpenShift(tx)) throw new AppError(409, 'cash.alreadyOpen');
      // Номер кезектен эмес, акыркысынан саналат: ишке ашпай калган аракет номерди өткөрүп жибербейт
      const last = await tx.cashShift.aggregate({ _max: { number: true } });
      const shift = await tx.cashShift.create({ data: { number: (last._max.number ?? 0) + 1, openedById: actor.id, openingCash: data.openingCash, openNote: data.note }, include: detailInclude });
      await audit(tx, { userId: actor.id, action: 'cash.open', entity: 'CashShift', entityId: shift.id, data: { number: shift.number, openingCash: data.openingCash }, ip: actor.ip });
      return present(shift);
    }, TX);
  } catch (e) {
    // Эки кызматкер бир эле учурда ачса, базадагы уникалдуу индекс экинчисин токтотот
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') throw new AppError(409, 'cash.alreadyOpen');
    throw e;
  }
}

async function loadOpen(tx: Tx) {
  const id = await lockOpenShift(tx);
  if (!id) throw new AppError(400, 'cash.notOpen');
  return present(await tx.cashShift.findUniqueOrThrow({ where: { id }, include: detailInclude }));
}

export async function addMovement(data: z.infer<typeof movementSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const shift = await loadOpen(tx);
    if (data.kind === 'EXPENSE' && data.amount > shift.totals.expected) {
      throw new AppError(400, 'cash.notEnough', { amount: formatMoney(shift.totals.expected) });
    }
    const m = await tx.cashMovement.create({ data: { ...data, shiftId: shift.id, userId: actor.id }, include: { user: person } });
    await audit(tx, { userId: actor.id, action: data.kind === 'INCOME' ? 'cash.income' : 'cash.expense', entity: 'CashMovement', entityId: m.id, data: { amount: data.amount, note: data.note }, ip: actor.ip });
    return m;
  }, TX);
}

/** Ачык нөөмөттө гана: админ баарын, калгандар өзү жазганын өчүрөт */
export async function deleteMovement(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const openId = await lockOpenShift(tx);
    const m = await tx.cashMovement.findFirst({ where: { id, deletedAt: null } });
    if (!m) throw notFound();
    if (actor.role !== 'ADMIN' && m.userId !== actor.id) throw forbidden();
    if (m.shiftId !== openId) throw new AppError(400, 'cash.shiftClosed');
    await tx.cashMovement.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, { userId: actor.id, action: 'cash.movementDelete', entity: 'CashMovement', entityId: id, data: { kind: m.kind, amount: m.amount, note: m.note }, ip: actor.ip });
  }, TX);
}

export async function closeShift(data: z.infer<typeof closeShiftSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const shift = await loadOpen(tx);
    const { expected } = shift.totals;
    const difference = data.countedCash - expected;
    if (difference !== 0 && !data.note) throw new AppError(400, 'cash.noteRequired');
    const closed = await tx.cashShift.update({
      where: { id: shift.id },
      data: { closedAt: new Date(), closedById: actor.id, expectedCash: expected, countedCash: data.countedCash, closeNote: data.note, totals: shift.totals as unknown as Prisma.InputJsonValue },
      include: detailInclude,
    });
    await audit(tx, { userId: actor.id, action: 'cash.close', entity: 'CashShift', entityId: shift.id, data: { number: shift.number, expected, counted: data.countedCash, difference }, ip: actor.ip });
    return present(closed);
  }, TX);
}
