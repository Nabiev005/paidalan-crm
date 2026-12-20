import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart3, BookUser, Clock3, Columns3, FileText, FileBarChart, LayoutDashboard, ListChecks, Settings, UserCog, Users, type LucideIcon } from 'lucide-react';
import { useAuth } from './useAuth';
import { useReference } from './useReference';
import type { MenuItemConfig, Permission, Role } from '../utils/types';
import { tn } from '../i18n';

/**
 * Менюдагы ар бир бет. Админ меню жөндөөсүндө атын, иретин, жашырылганын жана
 * кайсы ролдор көрөрүн өзгөртөт (backend/src/config/layout.ts).
 */
export interface MenuPage {
  key: string;
  path: string;
  icon: LucideIcon;
  perm: Permission;
  /** Демейки аты (админ өзгөртпөсө) */
  defaultLabel: string;
  /** Админ койгон аты, же демейкиси */
  label: string;
  /** Бул бетти көрө ала турган ролдор (укукка жараша) */
  allowedRoles: Role[];
  /** Админ тандаган ролдор */
  roles: Role[];
  hidden: boolean;
  /** Бул ролдордон жашырууга болбойт (бош болсо, эркин жашырылат) */
  lockedRoles: Role[];
  kind: 'builtin' | 'pipeline' | 'report';
  /** pipeline:<id> же report:<id> үчүн */
  refId?: string;
}

/** Ар бир укукка ээ ролдор (backend/src/config/permissions.ts менен бирдей) */
const PERM_ROLES: Partial<Record<Permission, Role[]>> = {
  'dashboard.view': ['ADMIN', 'SELLER'],
  'pipeline.view': ['ADMIN', 'SELLER'],
  'clients.view': ['ADMIN', 'SELLER', 'REGISTRAR'],
  'purchases.view': ['ADMIN', 'SELLER'],
  'tasks.view': ['ADMIN', 'SELLER'],
  'base.view': ['ADMIN', 'SELLER'],
  'cash.manage': ['ADMIN', 'SELLER'],
  'reports.view': ['ADMIN'],
  'users.manage': ['ADMIN'],
  'settings.manage': ['ADMIN'],
};

const BUILTIN: { key: string; path: string; icon: LucideIcon; perm: Permission }[] = [
  { key: 'dashboard', path: '/', icon: LayoutDashboard, perm: 'dashboard.view' },
  { key: 'clients', path: '/clients', icon: Users, perm: 'clients.view' },
  { key: 'base', path: '/base', icon: BookUser, perm: 'base.view' },
  { key: 'cash', path: '/cash', icon: Clock3, perm: 'cash.manage' },
  { key: 'tasks', path: '/tasks', icon: ListChecks, perm: 'tasks.view' },
  { key: 'summary', path: '/summary', icon: FileText, perm: 'reports.view' },
  { key: 'reports', path: '/reports', icon: BarChart3, perm: 'reports.view' },
  { key: 'users', path: '/users', icon: UserCog, perm: 'users.manage' },
  { key: 'settings', path: '/settings', icon: Settings, perm: 'settings.manage' },
];
/** backend/src/config/layout.ts'теги LOCKED_PAGES менен бирдей. Сменаны ачпай туруп сатуучу иштей албайт */
const LOCKED: Record<string, Role[]> = { users: ['ADMIN'], settings: ['ADMIN'], cash: ['ADMIN', 'SELLER'] };

/** Бардык беттер, админдин жөндөөсү колдонулган абалда (иретке салынган) */
export function useMenuPages(): MenuPage[] {
  const { t } = useTranslation();
  const { pipelines, reportPages, layout } = useReference();

  return useMemo(() => {
    const make = (
      base: { key: string; path: string; icon: LucideIcon; perm: Permission; defaultLabel: string; kind: MenuPage['kind']; refId?: string },
    ): MenuPage => {
      const allowedRoles = PERM_ROLES[base.perm] ?? ['ADMIN'];
      return { ...base, label: base.defaultLabel, allowedRoles, roles: allowedRoles, hidden: false, lockedRoles: LOCKED[base.key] ?? [] };
    };
    // Демейки ирет: башкы бет, воронкалар, кардарлар..., анализ, отчет беттери, колдонуучулар, жөндөөлөр
    const defaults: MenuPage[] = [];
    for (const b of BUILTIN) {
      defaults.push(make({ ...b, defaultLabel: t(`nav.${b.key}`), kind: 'builtin' }));
      if (b.key === 'dashboard') {
        for (const p of pipelines.filter((x) => x.isActive)) {
          defaults.push(make({ key: `pipeline:${p.id}`, path: `/pipeline/${p.id}`, icon: Columns3, perm: 'pipeline.view', defaultLabel: tn(p.name), kind: 'pipeline', refId: p.id }));
        }
      }
      if (b.key === 'reports') {
        for (const r of reportPages) {
          defaults.push(make({ key: `report:${r.id}`, path: `/r/${r.id}`, icon: FileBarChart, perm: 'dashboard.view', defaultLabel: tn(r.name), kind: 'report', refId: r.id }));
        }
      }
    }
    return applyConfig(defaults, layout.menu);
  }, [t, pipelines, reportPages, layout.menu]);
}

/** Админдин жөндөөсүн демейки тизмеге колдонот. Жаңы беттер (мисалы, жаңы воронка) табигый ордуна кошулат */
export function applyConfig(defaults: MenuPage[], config: MenuItemConfig[] | null): MenuPage[] {
  if (!config?.length) return defaults;
  const byKey = new Map(defaults.map((p) => [p.key, p]));
  const result: MenuPage[] = [];
  for (const c of config) {
    const page = byKey.get(c.key);
    if (!page) continue; // өчүрүлгөн воронка же отчет
    const roles = c.roles.filter((r) => page.allowedRoles.includes(r));
    result.push({
      ...page,
      label: tn(c.label?.trim() || page.defaultLabel),
      hidden: page.lockedRoles.length ? false : c.hidden,
      roles: [...page.lockedRoles.filter((r) => !roles.includes(r)), ...roles],
    });
    byKey.delete(c.key);
  }
  // Жөндөөдө жок беттер: демейки тизмедеги мурунку кошунасынан кийин коюлат
  for (const page of defaults) {
    if (!byKey.has(page.key)) continue;
    const idx = defaults.indexOf(page);
    let insertAt = 0;
    for (let i = idx - 1; i >= 0; i--) {
      const pos = result.findIndex((r) => r.key === defaults[i].key);
      if (pos >= 0) {
        insertAt = pos + 1;
        break;
      }
    }
    result.splice(insertAt, 0, page);
  }
  return result;
}

/** Учурдагы колдонуучуга көрүнгөн беттер */
export function useMenu() {
  const { user } = useAuth();
  const pages = useMenuPages();
  return useMemo(() => {
    const visible = user ? pages.filter((p) => !p.hidden && p.roles.includes(user.role) && user.permissions.includes(p.perm)) : [];
    return { pages, visible, canOpen: (key: string) => visible.some((p) => p.key === key) };
  }, [pages, user]);
}
