import type { NextFunction, Request, Response } from 'express';
import { prisma } from '../utils/prisma';
import { verifyAccessToken } from '../utils/jwt';
import { AppError } from '../utils/errors';

/** Bearer access токенди текшерет жана req.user'ди толтурат */
export async function auth(req: Request, _res: Response, next: NextFunction) {
  try {
    const header = req.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw new AppError(401, 'auth.unauthorized');

    let payload;
    try {
      payload = verifyAccessToken(header.slice(7));
    } catch {
      throw new AppError(401, 'auth.tokenInvalid');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: { id: true, name: true, role: true, isActive: true, tokenVersion: true },
    });
    if (!user || user.tokenVersion !== payload.tv) throw new AppError(401, 'auth.tokenInvalid');
    if (!user.isActive) throw new AppError(401, 'auth.userInactive');

    req.user = { id: user.id, name: user.name, role: user.role };
    next();
  } catch (err) {
    next(err);
  }
}
