import {
  BarChart3,
  Columns3,
  ListChecks,
  Percent,
  ShoppingBag,
  TrendingUp,
  Trophy,
  UserPlus,
  Users,
  Wallet,
  ClipboardPen,
  XCircle,
  History,
  PieChart,
  type LucideIcon,
} from 'lucide-react';
import type { Widget, WidgetSize, WidgetType } from '../../utils/types';

/** Виджеттердин тизмеси: аты i18n'де `widget.<type>`, сүрөттөмөсү `widget.<type>Hint` */
export interface WidgetMeta {
  icon: LucideIcon;
  sizes: WidgetSize[];
  defaultSize: WidgetSize;
  /** Анализ маалыматы керек — админге гана */
  adminOnly?: boolean;
  group: 'kpi' | 'chart' | 'list' | 'team';
}

export const WIDGETS: Record<WidgetType, WidgetMeta> = {
  kpi_newClients: { icon: UserPlus, sizes: [3, 4, 6], defaultSize: 3, group: 'kpi' },
  kpi_sales: { icon: ShoppingBag, sizes: [3, 4, 6], defaultSize: 3, group: 'kpi' },
  kpi_revenue: { icon: Wallet, sizes: [3, 4, 6], defaultSize: 3, group: 'kpi' },
  kpi_conversion: { icon: Percent, sizes: [3, 4, 6], defaultSize: 3, group: 'kpi' },
  trend_revenue: { icon: TrendingUp, sizes: [4, 6, 8, 12], defaultSize: 8, group: 'chart' },
  trend_newClients: { icon: BarChart3, sizes: [4, 6, 8, 12], defaultSize: 8, group: 'chart' },
  trend_sales: { icon: BarChart3, sizes: [4, 6, 8, 12], defaultSize: 6, group: 'chart' },
  funnel: { icon: Columns3, sizes: [3, 4, 6, 8, 12], defaultSize: 4, group: 'chart' },
  sources: { icon: PieChart, sizes: [4, 6, 8, 12], defaultSize: 4, group: 'chart' },
  top_products: { icon: Trophy, sizes: [3, 4, 6], defaultSize: 4, group: 'list' },
  tasks: { icon: ListChecks, sizes: [3, 4, 6], defaultSize: 4, group: 'list' },
  recent_clients: { icon: History, sizes: [6, 8, 12], defaultSize: 8, group: 'list' },
  sellers: { icon: Users, sizes: [8, 12], defaultSize: 12, adminOnly: true, group: 'team' },
  registrars: { icon: ClipboardPen, sizes: [4, 6, 8, 12], defaultSize: 6, adminOnly: true, group: 'team' },
  lost_reasons: { icon: XCircle, sizes: [4, 6, 8], defaultSize: 4, adminOnly: true, group: 'team' },
};

export const WIDGET_GROUPS: WidgetMeta['group'][] = ['kpi', 'chart', 'list', 'team'];

export const SIZE_LABEL: Record<WidgetSize, string> = { 3: '¼', 4: '⅓', 6: '½', 8: '⅔', 12: '1' };

export const needsAnalytics = (widgets: Widget[]) => widgets.some((w) => WIDGETS[w.type]?.adminOnly);

let counter = 0;
export function newWidget(type: WidgetType): Widget {
  counter += 1;
  return { id: `${type}-${Date.now().toString(36)}${counter}`, type, size: WIDGETS[type].defaultSize };
}
