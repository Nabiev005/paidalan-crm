import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';

/**
 * Сатуучу сменасын ачмайынча эч нерсе өзгөртө албайт (көрө алат).
 * Админге жана каттоочуга тийбейт: админ көзөмөлдөйт, каттоочунун кассасы жок.
 */
export async function requireShift(req: Request, _res: Response, next: NextFunction) {
  try {
    if (req.user?.role !== 'SELLER') return next();
    const open = await prisma.cashShift.findFirst({ where: { openedById: req.user.id, closedAt: null }, select: { id: true } });
    next(open ? undefined : new AppError(403, 'shift.required'));
  } catch (e) {
    next(e);
  }
}
