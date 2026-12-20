import { Prisma } from '@prisma/client';
import type { z } from 'zod';
import { prisma } from '../utils/prisma';
import { audit } from '../utils/audit';
import { AppError, forbidden, notFound } from '../utils/errors';
import type { Actor } from '../utils/actor';
import { addDays, resolveRange, startOfLocalDay } from '../utils/dateRange';
import { formatMoney } from '../utils/money';
import { isCash, shiftTotals, type ShiftTotals } from '../utils/payment';
import { staffHours } from '../utils/shiftHours';
import type { closeShiftSchema, movementSchema, openShiftSchema, shiftHoursSchema, shiftListSchema } from '../validators/cash.validator';

type Tx = Prisma.TransactionClient;
const TX = { timeout: 20000, maxWait: 10000 };
const person = { select: { id: true, name: true } } as const;

/**
 * Кызматкердин ачык сменасын кулпулап алат: смена жабылып жаткан учурда ага сатуу же чыгым кошулуп калбайт.
 */
async function lockOpenShift(tx: Tx, userId: string): Promise<string | null> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "CashShift" WHERE "openedById" = ${userId} AND "closedAt" IS NULL FOR UPDATE`;
  return rows[0]?.id ?? null;
}

async function lockIfOpen(tx: Tx, shiftId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "CashShift" WHERE "id" = ${shiftId} AND "closedAt" IS NULL FOR UPDATE`;
  return rows.length > 0;
}

/**
 * Бүгүнкү сатуу аны жазган кызматкердин ачык сменасына түшөт. Админ өз сменасыз жазса, сатуучунун сменасына.
 * Өткөн күн менен жазылган сатуу түшпөйт.
 */
export async function linkToOpenShift(tx: Tx, purchasedAt: Date, actorId: string, sellerId: string): Promise<string | null> {
  const today = startOfLocalDay(new Date());
  if (purchasedAt < today || purchasedAt >= addDays(today, 1)) return null;
  return (await lockOpenShift(tx, actorId)) ?? (sellerId === actorId ? null : lockOpenShift(tx, sellerId));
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
    // Жабылган сменанын эсеби жабылган учурдагыдай калат
    totals: (totals as unknown as ShiftTotals | null) ?? shiftTotals(shift.openingCash, purchases, shift.movements),
    difference: shift.countedCash !== null && shift.expectedCash !== null ? shift.countedCash - shift.expectedCash : null,
  };
}

/** Колдонуучунун өз ачык сменасы жана акыркы жабылган сменада калган акча (жаңысын ачканда сунушталат) */
export async function current(actor: Actor) {
  const [shift, last] = await Promise.all([
    prisma.cashShift.findFirst({ where: { openedById: actor.id, closedAt: null }, include: detailInclude }),
    prisma.cashShift.findFirst({ where: { closedAt: { not: null } }, orderBy: { closedAt: 'desc' }, select: { countedCash: true, openedBy: person } }),
  ]);
  return { shift: shift ? present(shift) : null, last: last ? { cash: last.countedCash ?? 0, name: last.openedBy.name } : null };
}

/** Админ бардык сменаларды, сатуучу өзүнүкүн гана көрөт */
function shiftScope(actor: Actor): Prisma.CashShiftWhereInput {
  return actor.role === 'ADMIN' ? {} : { openedById: actor.id };
}

/** Азыр ким иштеп жатат (админ) */
export async function listActive() {
  const shifts = await prisma.cashShift.findMany({ where: { closedAt: null }, include: detailInclude, orderBy: { openedAt: 'asc' } });
  return shifts.map((s) => {
    const { purchases: _p, movements: _m, ...row } = present(s);
    return row;
  });
}

function openedIn(query: z.infer<typeof shiftHoursSchema>): Prisma.CashShiftWhereInput {
  const range = resolveRange(query.preset, query.from, query.to);
  return { openedAt: { gte: range.start, lt: range.end }, ...(query.userId ? { openedById: query.userId } : {}) };
}

/** Мезгил ичинде ким канча убакыт иштеди (админ) */
export async function hours(query: z.infer<typeof shiftHoursSchema>) {
  return staffHours(await prisma.cashShift.findMany({ where: openedIn(query), select: { openedAt: true, closedAt: true, openedBy: person } }));
}

export async function listShifts(query: z.infer<typeof shiftListSchema>, actor: Actor) {
  const where: Prisma.CashShiftWhereInput = { AND: [{ closedAt: { not: null } }, shiftScope(actor), openedIn(query)] };
  const [items, total] = await Promise.all([
    prisma.cashShift.findMany({ where, include: { openedBy: person, closedBy: person }, orderBy: { openedAt: 'desc' }, skip: (query.page - 1) * query.pageSize, take: query.pageSize }),
    prisma.cashShift.count({ where }),
  ]);
  return { items: items.map((s) => ({ ...s, difference: (s.countedCash ?? 0) - (s.expectedCash ?? 0) })), total, page: query.page, pageSize: query.pageSize };
}

export async function getShift(id: string, actor: Actor) {
  const shift = await prisma.cashShift.findFirst({ where: { AND: [{ id }, shiftScope(actor)] }, include: detailInclude });
  if (!shift) throw notFound();
  return present(shift);
}

export async function openShift(data: z.infer<typeof openShiftSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    // Эки адам бир учурда ачса, номерлери дал келип калбасын
    await tx.$executeRaw`SELECT pg_advisory_xact_lock(7305001)`;
    if (await lockOpenShift(tx, actor.id)) throw new AppError(409, 'cash.alreadyOpen');
    const last = await tx.cashShift.aggregate({ _max: { number: true } });
    const shift = await tx.cashShift.create({ data: { number: (last._max.number ?? 0) + 1, openedById: actor.id, openingCash: data.openingCash, openNote: data.note }, include: detailInclude });
    await audit(tx, { userId: actor.id, action: 'cash.open', entity: 'CashShift', entityId: shift.id, data: { number: shift.number, openingCash: data.openingCash }, ip: actor.ip });
    return present(shift);
  }, TX);
}

async function loadOpen(tx: Tx, actor: Actor) {
  const id = await lockOpenShift(tx, actor.id);
  if (!id) throw new AppError(400, 'cash.notOpen');
  return present(await tx.cashShift.findUniqueOrThrow({ where: { id }, include: detailInclude }));
}

/** Админ башка кызматкердин жабылбай калган сменасын да жаба алат */
async function loadForClose(tx: Tx, actor: Actor, shiftId?: string) {
  if (!shiftId) return loadOpen(tx, actor);
  const shift = await tx.cashShift.findUnique({ where: { id: shiftId }, select: { openedById: true } });
  if (!shift) throw notFound();
  if (actor.role !== 'ADMIN' && shift.openedById !== actor.id) throw forbidden();
  if (!(await lockIfOpen(tx, shiftId))) throw new AppError(400, 'cash.shiftClosed');
  return present(await tx.cashShift.findUniqueOrThrow({ where: { id: shiftId }, include: detailInclude }));
}

export async function addMovement(data: z.infer<typeof movementSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const shift = await loadOpen(tx, actor);
    if (data.kind === 'EXPENSE' && data.amount > shift.totals.expected) {
      throw new AppError(400, 'cash.notEnough', { amount: formatMoney(shift.totals.expected) });
    }
    const m = await tx.cashMovement.create({ data: { ...data, shiftId: shift.id, userId: actor.id }, include: { user: person } });
    await audit(tx, { userId: actor.id, action: data.kind === 'INCOME' ? 'cash.income' : 'cash.expense', entity: 'CashMovement', entityId: m.id, data: { amount: data.amount, note: data.note }, ip: actor.ip });
    return m;
  }, TX);
}

/** Ачык сменада гана: админ баарын, калгандар өзү жазганын өчүрөт */
export async function deleteMovement(id: string, actor: Actor) {
  await prisma.$transaction(async (tx) => {
    const m = await tx.cashMovement.findFirst({ where: { id, deletedAt: null } });
    if (!m) throw notFound();
    if (actor.role !== 'ADMIN' && m.userId !== actor.id) throw forbidden();
    if (!(await lockIfOpen(tx, m.shiftId))) throw new AppError(400, 'cash.shiftClosed');
    await tx.cashMovement.update({ where: { id }, data: { deletedAt: new Date() } });
    await audit(tx, { userId: actor.id, action: 'cash.movementDelete', entity: 'CashMovement', entityId: id, data: { kind: m.kind, amount: m.amount, note: m.note }, ip: actor.ip });
  }, TX);
}

export async function closeShift(data: z.infer<typeof closeShiftSchema>, actor: Actor) {
  return prisma.$transaction(async (tx) => {
    const shift = await loadForClose(tx, actor, data.shiftId);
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
