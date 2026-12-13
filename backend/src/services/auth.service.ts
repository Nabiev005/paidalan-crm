import bcrypt from 'bcryptjs';
import type { User } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { permissionsOf } from '../config/permissions';
import { audit } from '../utils/audit';

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCK_MINUTES = 15;
const BCRYPT_ROUNDS = 12;
// Колдонуучу жок болсо да убакыт бирдей болушу үчүн (логинди болжолдоодон коргойт)
let dummyHash: Promise<string> | null = null;
const getDummyHash = () => (dummyHash ??= bcrypt.hash('paidalan-dummy-password', BCRYPT_ROUNDS));

export const hashPassword = (password: string) => bcrypt.hash(password, BCRYPT_ROUNDS);

export function publicUser(user: Pick<User, 'id' | 'name' | 'username' | 'role' | 'phone'>) {
  return {
    id: user.id,
    name: user.name,
    username: user.username,
    role: user.role,
    phone: user.phone,
    permissions: permissionsOf(user.role),
  };
}

function issueTokens(user: Pick<User, 'id' | 'role' | 'tokenVersion'>, remember: boolean) {
  return {
    accessToken: signAccessToken({ sub: user.id, role: user.role, tv: user.tokenVersion }),
    refreshToken: signRefreshToken({ sub: user.id, tv: user.tokenVersion, rm: remember }),
  };
}

export async function login(username: string, password: string, remember: boolean, ip?: string) {
  const user = await prisma.user.findUnique({ where: { username } });
  if (!user) {
    await bcrypt.compare(password, await getDummyHash());
    throw new AppError(401, 'auth.invalidCredentials');
  }

  const now = new Date();
  if (user.lockedUntil && user.lockedUntil > now) {
    const minutes = Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60000);
    throw new AppError(423, 'auth.locked', { minutes });
  }

  const ok = await bcrypt.compare(password, user.passwordHash);
  if (!ok) {
    const attempts = user.failedLoginCount + 1;
    if (attempts >= MAX_FAILED_ATTEMPTS) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginCount: 0, lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60000) },
      });
      await audit(prisma, { userId: user.id, action: 'auth.locked', entity: 'User', entityId: user.id, ip });
      throw new AppError(423, 'auth.locked', { minutes: LOCK_MINUTES });
    }
    await prisma.user.update({ where: { id: user.id }, data: { failedLoginCount: attempts } });
    throw new AppError(401, 'auth.invalidCredentials');
  }

  if (!user.isActive) throw new AppError(403, 'auth.userInactive');

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: now },
  });
  await audit(prisma, { userId: user.id, action: 'auth.login', entity: 'User', entityId: user.id, ip });

  return { user: publicUser(updated), ...issueTokens(updated, remember) };
}

export async function refresh(refreshToken: string) {
  let payload;
  try {
    payload = verifyRefreshToken(refreshToken);
  } catch {
    throw new AppError(401, 'auth.tokenInvalid');
  }
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user || user.tokenVersion !== payload.tv) throw new AppError(401, 'auth.tokenInvalid');
  if (!user.isActive) throw new AppError(401, 'auth.userInactive');
  return { user: publicUser(user), ...issueTokens(user, payload.rm) };
}

export async function me(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  return publicUser(user);
}

export async function changePassword(userId: string, currentPassword: string, newPassword: string, ip?: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new AppError(400, 'auth.wrongPassword');
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { passwordHash: await hashPassword(newPassword), tokenVersion: { increment: 1 } },
  });
  await audit(prisma, { userId, action: 'auth.changePassword', entity: 'User', entityId: userId, ip });
  return issueTokens(updated, false);
}

/** Активдүү демо аккаунттар — login барагындагы тез кирүү баскычтары үчүн. `disable-demo` иштетилгенден кийин бош тизме кайтат. */
export async function demoAccounts() {
  return prisma.user.findMany({
    where: { isDemo: true, isActive: true },
    select: { username: true, name: true, role: true },
    orderBy: { createdAt: 'asc' },
  });
}
