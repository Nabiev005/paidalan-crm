import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env } from '../config/env';

export interface AccessPayload {
  sub: string;
  role: Role;
  tv: number;
}

export interface RefreshPayload {
  sub: string;
  tv: number;
  rm: boolean; // "мени эстеп кал"
}

export function signAccessToken(payload: AccessPayload): string {
  return jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: env.JWT_ACCESS_TTL } as SignOptions);
}

export function signRefreshToken(payload: RefreshPayload): string {
  const expiresIn = payload.rm ? env.JWT_REFRESH_TTL_REMEMBER : env.JWT_REFRESH_TTL;
  return jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn } as SignOptions);
}

export function verifyAccessToken(token: string): AccessPayload {
  return jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessPayload;
}

export function verifyRefreshToken(token: string): RefreshPayload {
  return jwt.verify(token, env.JWT_REFRESH_SECRET) as RefreshPayload;
}
