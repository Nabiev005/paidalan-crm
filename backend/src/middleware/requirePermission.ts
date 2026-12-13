import type { NextFunction, Request, Response } from 'express';
import { hasPermission, type Permission } from '../config/permissions';
import { AppError } from '../utils/errors';

/** Берилген укуктардын жок дегенде бирөөсү болушу керек */
export function requirePermission(...permissions: Permission[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user) return next(new AppError(401, 'auth.unauthorized'));
    const ok = permissions.some((p) => hasPermission(req.user!.role, p));
    if (!ok) return next(new AppError(403, 'auth.forbidden'));
    next();
  };
}

export function can(req: Request, permission: Permission): boolean {
  return !!req.user && hasPermission(req.user.role, permission);
}
