import type { Request, Response } from 'express';
import * as service from '../services/auth.service';
import { changePasswordSchema, googleLoginSchema, loginSchema, refreshSchema } from '../validators/auth.validator';
import { audit } from '../utils/audit';
import { prisma } from '../utils/prisma';
import { env } from '../config/env';

export async function login(req: Request, res: Response) {
  const { username, password, remember } = loginSchema.parse(req.body);
  res.json(await service.login(username, password, remember, req.ip));
}

export async function refresh(req: Request, res: Response) {
  const { refreshToken } = refreshSchema.parse(req.body);
  res.json(await service.refresh(refreshToken));
}

export async function me(req: Request, res: Response) {
  res.json(await service.me(req.user!.id));
}

export async function logout(req: Request, res: Response) {
  await audit(prisma, { userId: req.user!.id, action: 'auth.logout', entity: 'User', entityId: req.user!.id, ip: req.ip });
  res.status(204).end();
}

export async function changePassword(req: Request, res: Response) {
  const { currentPassword, newPassword } = changePasswordSchema.parse(req.body);
  res.json(await service.changePassword(req.user!.id, currentPassword, newPassword, req.ip));
}

export async function demoAccounts(_req: Request, res: Response) {
  res.json(await service.demoAccounts());
}

/** Login барагы үчүн ачык жөндөөлөр (Google Client ID жашыруун эмес) */
export async function config(_req: Request, res: Response) {
  res.json({ googleClientId: env.GOOGLE_CLIENT_ID || null });
}

export async function google(req: Request, res: Response) {
  const { credential, remember } = googleLoginSchema.parse(req.body);
  res.json(await service.googleLogin(credential, remember, req.ip));
}
