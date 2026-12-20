import { z } from 'zod';
import type { Role } from '@prisma/client';
import { id } from '../validators/common';

/**
 * Админ жөндөй турган беттер: меню, башкы беттин виджеттери, отчет беттери.
 * Бул жерде алардын түзүлүшү жана Zod текшерүүсү.
 */

// ───────────── Виджеттер ─────────────

export const WIDGET_TYPES = [
  'kpi_newClients',
  'kpi_sales',
  'kpi_revenue',
  'kpi_conversion',
  'trend_revenue',
  'trend_newClients',
  'trend_sales',
  'funnel',
  'sources',
  'top_products',
  'tasks',
  'recent_clients',
  'sellers',
  'registrars',
  'lost_reasons',
] as const;
export type WidgetType = (typeof WIDGET_TYPES)[number];

/** Анализ маалыматын талап кылган виджеттер — админге гана көрүнөт */
export const ADMIN_WIDGETS: WidgetType[] = ['sellers', 'registrars', 'lost_reasons'];

/** Тор 12 мамычалуу: 3 = ¼, 4 = ⅓, 6 = ½, 8 = ⅔, 12 = толук */
export const WIDGET_SIZES = [3, 4, 6, 8, 12] as const;

export const widgetSchema = z.object({
  id: z.string().trim().min(1).max(40),
  type: z.enum(WIDGET_TYPES),
  size: z.union([z.literal(3), z.literal(4), z.literal(6), z.literal(8), z.literal(12)]),
  options: z.object({ pipelineId: id.optional() }).partial().optional(),
});
export const widgetsSchema = z.array(widgetSchema).max(40);
export type Widget = z.infer<typeof widgetSchema>;

const w = (type: WidgetType, size: Widget['size']): Widget => ({ id: type, type, size });

export const DEFAULT_DASHBOARD: Widget[] = [
  w('kpi_newClients', 3),
  w('kpi_sales', 3),
  w('kpi_revenue', 3),
  w('kpi_conversion', 3),
  w('trend_revenue', 8),
  w('funnel', 4),
  w('trend_newClients', 8),
  w('sources', 4),
  w('recent_clients', 6),
  w('tasks', 3),
  w('top_products', 3),
];

// ───────────── Отчет беттери ─────────────

export const reportFiltersSchema = z
  .object({
    pipelineId: id.nullable().optional(),
    sourceId: id.nullable().optional(),
    ownerId: id.nullable().optional(),
  })
  .default({});

export const reportPageSchema = z.object({
  name: z.string().trim().min(1).max(60),
  filters: reportFiltersSchema,
  widgets: widgetsSchema.default([]),
});

// ───────────── Меню ─────────────

export const BUILTIN_PAGES = ['dashboard', 'clients', 'base', 'cash', 'tasks', 'summary', 'reports', 'users', 'settings'] as const;
/**
 * Бул беттерди ушул ролдордон жашырууга болбойт: админ системаны кайра жөндөй албай калат,
 * сатуучу болсо сменасын ача албай, иштей албай калат.
 */
export const LOCKED_PAGES: Record<string, Role[]> = { users: ['ADMIN'], settings: ['ADMIN'], cash: ['ADMIN', 'SELLER'] };

const ROLES = ['ADMIN', 'SELLER', 'REGISTRAR'] as const;

export const menuItemSchema = z.object({
  key: z.string().regex(/^(dashboard|clients|base|cash|tasks|summary|reports|users|settings|pipeline:[A-Za-z0-9_-]+|report:[A-Za-z0-9_-]+)$/, { message: 'v.invalid' }),
  label: z.string().trim().max(40).nullable().optional(),
  hidden: z.boolean().default(false),
  roles: z.array(z.enum(ROLES)).max(3),
});
export const menuSchema = z.array(menuItemSchema).max(100);
export type MenuItem = z.infer<typeof menuItemSchema>;

/** Кулпуланган беттер өз ролдоруна ар дайым көрүнөт */
export function normalizeMenu(items: MenuItem[]): MenuItem[] {
  const seen = new Set<string>();
  return items
    .filter((i) => !seen.has(i.key) && seen.add(i.key))
    .map((i) => {
      const label = i.label?.trim() || null;
      const locked = LOCKED_PAGES[i.key];
      if (!locked) return { ...i, label };
      return { ...i, label, hidden: false, roles: [...locked, ...i.roles.filter((r) => !locked.includes(r))] };
    });
}
