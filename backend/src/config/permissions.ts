import type { Role } from '@prisma/client';

export const PERMISSIONS = [
  'dashboard.view',
  'clients.view', // тизме (көрүү чөйрөсү ролго жараша: clientScope)
  'clients.create',
  'clients.edit',
  'clients.delete',
  'clients.assign', // сатуучуну бекитүү/алмаштыруу
  'clients.export',
  'pipeline.view',
  'pipeline.move',
  'purchases.view',
  'purchases.manage',
  'tasks.view',
  'tasks.manage',
  'base.view', // база: ар бир кардар менен эмне болгону
  'cash.manage', // касса нөөмөтүн ачуу, жабуу, кирим-чыгым
  'reports.view', // сатуучулар боюнча талдоо
  'settings.manage', // этаптар, булактар, талаалар, тапшырма түрлөрү, дүкөн
  'users.manage',
  'audit.view',
] as const;

export type Permission = (typeof PERMISSIONS)[number];

const SELLER: Permission[] = [
  'dashboard.view',
  'clients.view',
  'clients.create',
  'clients.edit',
  'pipeline.view',
  'pipeline.move',
  'purchases.view',
  'purchases.manage',
  'tasks.view',
  'tasks.manage',
  'base.view',
  'cash.manage',
];

/** Регистратор кардарды каттайт гана жана өзү каттагандарды көрөт */
const REGISTRAR: Permission[] = ['clients.view', 'clients.create'];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  ADMIN: PERMISSIONS,
  SELLER,
  REGISTRAR,
};

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function permissionsOf(role: Role): Permission[] {
  return [...ROLE_PERMISSIONS[role]];
}

/**
 * Кайсы кардарларды көрө алат:
 * ADMIN — баарын; SELLER — өзүнө бекитилгендерди жана эч кимге бекитилбегендерди; REGISTRAR — өзү каттагандарды.
 */
export type ClientScope = { kind: 'all' } | { kind: 'seller'; userId: string } | { kind: 'creator'; userId: string };

export function clientScope(user: { id: string; role: Role }): ClientScope {
  if (user.role === 'ADMIN') return { kind: 'all' };
  if (user.role === 'SELLER') return { kind: 'seller', userId: user.id };
  return { kind: 'creator', userId: user.id };
}

/** Ушул кардарды көрө алабы (scope боюнча) */
export function canSeeClient(scope: ClientScope, client: { ownerId: string | null; createdById: string }): boolean {
  if (scope.kind === 'all') return true;
  if (scope.kind === 'seller') return client.ownerId === scope.userId || client.ownerId === null;
  return client.createdById === scope.userId;
}
