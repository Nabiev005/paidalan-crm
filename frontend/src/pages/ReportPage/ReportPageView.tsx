import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Filter, LayoutGrid, Trash2 } from 'lucide-react';
import { settingsApi } from '../../services';
import { useAuth } from '../../hooks/useAuth';
import { useReference } from '../../hooks/useReference';
import { useMenuPages } from '../../hooks/useMenu';
import { useToast } from '../../hooks/useToast';
import { useWidgetData } from '../../hooks/useWidgetData';
import { PeriodPicker } from '../../components/PeriodPicker';
import { WidgetBoard } from '../../components/widgets/WidgetBoard';
import { EditBar } from '../../components/widgets/EditBar';
import { ConfirmDialog } from '../../components/ui/Modal';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import type { RangeParams, ReportFilters, Widget } from '../../utils/types';
import { tn } from '../../i18n';

interface Draft {
  name: string;
  filters: ReportFilters;
  widgets: Widget[];
}

/** Админ түзгөн отчет бети: өз чыпкалары жана виджеттери бар */
export default function ReportPageView() {
  const { id = '' } = useParams();
  const { t } = useTranslation();
  const toast = useToast();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { reportPages, activePipelines, sources, staff, loaded, reload } = useReference();
  const page = reportPages.find((p) => p.id === id);
  const label = useMenuPages().find((p) => p.key === `report:${id}`)?.label;
  const isAdmin = user?.role === 'ADMIN';

  const [range, setRange] = useState<RangeParams>({ preset: 'month' });
  const [filters, setFilters] = useState<ReportFilters>({});
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Бет алмашканда же сакталганда — сакталган чыпкаларга кайтабыз
  useEffect(() => {
    setFilters(page?.filters ?? {});
    setDraft(null);
  }, [page]);

  const widgets = draft?.widgets ?? page?.widgets ?? [];
  const activeFilters = draft?.filters ?? filters;
  const { data, analytics, loading } = useWidgetData(range, activeFilters, widgets);

  if (!loaded) return <div className="page"><Skeleton height={44} count={4} /></div>;
  if (!page) return <div className="page"><EmptyState title={t('report.notFound')} text={t('report.notFoundText')} /></div>;

  const setFilter = (key: keyof ReportFilters, value: string) => {
    const next = { ...activeFilters, [key]: value || null };
    if (draft) setDraft({ ...draft, filters: next });
    else setFilters(next);
  };

  const save = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await settingsApi.updateReportPage(page.id, { name: draft.name.trim(), filters: draft.filters, widgets: draft.widgets });
      await reload();
      toast.success(t('common.saved'));
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  const remove = async () => {
    setSaving(true);
    try {
      await settingsApi.deleteReportPage(page.id);
      setConfirmDelete(false);
      navigate('/', { replace: true });
      await reload();
      toast.success(t('report.deleted'));
    } catch (e) {
      toast.error(e);
      setSaving(false);
    }
  };

  const sellers = staff.filter((s) => s.role !== 'REGISTRAR');

  return (
    <div className="page">
      <div className="page-header">
        <div>
          {draft ? (
            <input className="input report-title-input" value={draft.name} maxLength={60} onChange={(e) => setDraft({ ...draft, name: e.target.value })} aria-label={t('report.name')} />
          ) : (
            <h1>{label ?? tn(page.name)}</h1>
          )}
          <p className="page-subtitle">{t('report.subtitle')}</p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <PeriodPicker value={range} onChange={setRange} />
          {isAdmin && !draft && (
            <button className="btn btn-secondary" onClick={() => setDraft({ name: page.name, filters, widgets: page.widgets })}>
              <LayoutGrid size={18} /> {t('widget.customize')}
            </button>
          )}
          {isAdmin && draft && (
            <button className="btn btn-secondary" onClick={() => setConfirmDelete(true)} disabled={saving}>
              <Trash2 size={18} /> {t('report.delete')}
            </button>
          )}
        </div>
      </div>

      <div className="report-filters">
        <Filter size={16} className="muted" aria-hidden />
        {activePipelines.length > 1 && (
          <select className="select" value={activeFilters.pipelineId ?? ''} onChange={(e) => setFilter('pipelineId', e.target.value)} aria-label={t('client.pipeline')}>
            <option value="">{t('clients.allPipelines')}</option>
            {activePipelines.map((p) => (
              <option key={p.id} value={p.id}>{tn(p.name)}</option>
            ))}
          </select>
        )}
        <select className="select" value={activeFilters.sourceId ?? ''} onChange={(e) => setFilter('sourceId', e.target.value)} aria-label={t('client.source')}>
          <option value="">{t('report.allSources')}</option>
          {sources.map((s) => (
            <option key={s.id} value={s.id}>{tn(s.name)}</option>
          ))}
        </select>
        {isAdmin && (
          <select className="select" value={activeFilters.ownerId ?? ''} onChange={(e) => setFilter('ownerId', e.target.value)} aria-label={t('client.owner')}>
            <option value="">{t('report.allOwners')}</option>
            <option value="none">{t('report.noOwner')}</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        )}
        {draft && <span className="small muted">{t('report.filtersSaved')}</span>}
      </div>

      {draft && <EditBar saving={saving} onCancel={() => setDraft(null)} onSave={save} />}
      <WidgetBoard
        widgets={widgets}
        data={data}
        analytics={analytics}
        loading={loading}
        filters={activeFilters}
        onChange={draft ? (w) => setDraft({ ...draft, widgets: w }) : undefined}
      />

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={remove}
        loading={saving}
        danger
        title={t('report.deleteTitle')}
        text={t('report.deleteText', { name: tn(page.name) })}
        confirmText={t('common.delete')}
      />
    </div>
  );
}
