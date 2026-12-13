import bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { OAuth2Client } from 'google-auth-library';
import type { User } from '@prisma/client';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/errors';
import { signAccessToken, signRefreshToken, verifyRefreshToken } from '../utils/jwt';
import { permissionsOf } from '../config/permissions';
import { audit } from '../utils/audit';
import { env } from '../config/env';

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

// ───────────── Google менен кирүү ─────────────

let googleClient: OAuth2Client | null = null;
const getGoogleClient = () => (googleClient ??= new OAuth2Client(env.GOOGLE_CLIENT_ID));

/** Google ID-токенин текшерип, тастыкталган email'ди кайтарат. Тесттерде алмаштырса болот. */
export let verifyGoogleCredential = async (credential: string): Promise<{ email: string; name: string }> => {
  try {
    const ticket = await getGoogleClient().verifyIdToken({ idToken: credential, audience: env.GOOGLE_CLIENT_ID });
    const p = ticket.getPayload();
    if (!p?.email || !p.email_verified) throw new Error('email not verified');
    return { email: p.email.toLowerCase(), name: p.name?.trim() || p.email.split('@')[0] };
  } catch {
    throw new AppError(401, 'auth.googleInvalid');
  }
};
export const setGoogleVerifier = (fn: typeof verifyGoogleCredential) => {
  verifyGoogleCredential = fn;
};

/** Email'ден бош логин ойлоп табат: kgtube004@gmail.com → kgtube004 (бош эмес болсо kgtube004_2 …) */
async function freeUsername(email: string) {
  const base = (email.split('@')[0].toLowerCase().replace(/[^a-z0-9._]/g, '') || 'user').slice(0, 40).padEnd(3, '0');
  for (let i = 1; ; i++) {
    const candidate = i === 1 ? base : `${base}_${i}`;
    if (!(await prisma.user.findUnique({ where: { username: candidate } }))) return candidate;
  }
}

/**
 * Google аккаунту менен кирүү. Админ кошкон (email'и жазылган) колдонуучулар гана кире алат.
 * ADMIN_EMAILS тизмесиндеги email биринчи жолу киргенде ADMIN болуп түзүлөт.
 */
export async function googleLogin(credential: string, remember: boolean, ip?: string) {
  if (!env.GOOGLE_CLIENT_ID) throw new AppError(400, 'auth.googleDisabled');
  const { email, name } = await verifyGoogleCredential(credential);

  let user = await prisma.user.findUnique({ where: { email } });
  if (!user && env.adminEmails.includes(email)) {
    const username = await freeUsername(email);
    const passwordHash = await hashPassword(randomBytes(32).toString('hex'));
    user = await prisma.$transaction(async (tx) => {
      const created = await tx.user.create({ data: { email, username, name, role: 'ADMIN', passwordHash } });
      await audit(tx, { userId: created.id, action: 'user.create', entity: 'User', entityId: created.id, data: { username, role: 'ADMIN', via: 'google', email }, ip });
      return created;
    });
  }
  if (!user) throw new AppError(403, 'auth.googleNotInvited', { email });
  if (!user.isActive) throw new AppError(403, 'auth.userInactive');

  const updated = await prisma.user.update({
    where: { id: user.id },
    data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
  });
  await audit(prisma, { userId: user.id, action: 'auth.login', entity: 'User', entityId: user.id, data: { method: 'google' }, ip });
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
