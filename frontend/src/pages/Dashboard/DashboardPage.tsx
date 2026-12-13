import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LayoutGrid } from 'lucide-react';
import { settingsApi } from '../../services';
import { useAuth } from '../../hooks/useAuth';
import { useReference } from '../../hooks/useReference';
import { useMenuPages } from '../../hooks/useMenu';
import { useToast } from '../../hooks/useToast';
import { useWidgetData } from '../../hooks/useWidgetData';
import { PeriodPicker } from '../../components/PeriodPicker';
import { WidgetBoard } from '../../components/widgets/WidgetBoard';
import { EditBar } from '../../components/widgets/EditBar';
import type { RangeParams, Widget } from '../../utils/types';

/** Башкы бет: админ тандаган виджеттер. Админ «Жөндөө» баскычы менен ушул жерден өзгөртөт */
export default function DashboardPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const { layout, reload } = useReference();
  const label = useMenuPages().find((p) => p.key === 'dashboard')?.label;
  const [range, setRange] = useState<RangeParams>({ preset: 'month' });
  const [draft, setDraft] = useState<Widget[] | null>(null);
  const [saving, setSaving] = useState(false);
  const widgets = draft ?? layout.dashboard;
  const { data, analytics, loading } = useWidgetData(range, undefined, widgets);
  const isAdmin = user?.role === 'ADMIN';

  const run = async (fn: () => Promise<unknown>) => {
    setSaving(true);
    try {
      await fn();
      await reload();
      setDraft(null);
      toast.success(t('common.saved'));
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{label ?? t('dashboard.title')}</h1>
          <p className="page-subtitle">{user?.role === 'SELLER' ? t('dashboard.subtitleSeller') : t('dashboard.subtitle')}</p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <PeriodPicker value={range} onChange={setRange} />
          {isAdmin && !draft && (
            <button className="btn btn-secondary" onClick={() => setDraft(layout.dashboard)} title={t('widget.customizeHome')}>
              <LayoutGrid size={18} /> {t('widget.customize')}
            </button>
          )}
        </div>
      </div>
      {draft && (
        <EditBar
          saving={saving}
          onCancel={() => setDraft(null)}
          onSave={() => run(() => settingsApi.saveDashboard(draft))}
          onReset={() => run(() => settingsApi.resetDashboard())}
        />
      )}
      <WidgetBoard widgets={widgets} data={data} analytics={analytics} loading={loading} onChange={draft ? setDraft : undefined} />
    </div>
  );
}
