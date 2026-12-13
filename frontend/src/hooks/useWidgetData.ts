import { reportsApi } from '../services';
import { useAsync } from './useAsync';
import { useAuth } from './useAuth';
import { useClientCard } from './useClientCard';
import { rangeReady } from '../components/PeriodPicker';
import { needsAnalytics } from '../components/widgets/catalog';
import type { RangeParams, ReportFilters, Widget } from '../utils/types';

/** Бош чыпкаларды алып салат (сервер аларды "баары" деп түшүнөт) */
export function cleanFilters(f: ReportFilters = {}): ReportFilters {
  return Object.fromEntries(Object.entries(f).filter(([, v]) => !!v)) as ReportFilters;
}

/** Виджеттер үчүн маалымат: башкы беттин көрсөткүчтөрү жана (керек болсо) сатуучулардын анализи */
export function useWidgetData(range: RangeParams, filters: ReportFilters | undefined, widgets: Widget[]) {
  const { user } = useAuth();
  const card = useClientCard();
  const f = cleanFilters(filters);
  const key = JSON.stringify(f);
  const ready = rangeReady(range);
  const wantAnalytics = user?.role === 'ADMIN' && needsAnalytics(widgets);

  const dashboard = useAsync(() => (ready ? reportsApi.dashboard(range, f) : Promise.resolve(null)), [range.preset, range.from, range.to, key, card.version]);
  const analytics = useAsync(
    () => (ready && wantAnalytics ? reportsApi.analytics(range, f) : Promise.resolve(null)),
    [range.preset, range.from, range.to, key, wantAnalytics],
  );
  return { data: dashboard.data, analytics: analytics.data, loading: dashboard.loading || analytics.loading };
}
