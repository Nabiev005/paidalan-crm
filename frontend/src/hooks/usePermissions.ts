import { useCallback } from 'react';
import { useAuth } from './useAuth';
import type { Permission } from '../utils/types';

/** Укуктар серверден келет (backend/src/config/permissions.ts) — меню жана баскычтар ушул боюнча жашырылат */
export function usePermissions() {
  const { user } = useAuth();
  const can = useCallback((...perms: Permission[]) => !!user && perms.some((p) => user.permissions.includes(p)), [user]);
  return { can, role: user?.role };
}
