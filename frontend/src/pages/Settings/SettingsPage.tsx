import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { settingsApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useReference } from '../../hooks/useReference';
import { useToast } from '../../hooks/useToast';
import { usePermissions } from '../../hooks/usePermissions';
import { Tabs, Field } from '../../components/ui/Form';
import { DataTable } from '../../components/ui/DataTable';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDateTime } from '../../utils/format';
import { FieldsSettings, SourcesSettings, StagesSettings, TaskTypesSettings } from './ListSettings';
import { MenuSettings } from './MenuSettings';
import { TelegramSettings } from './TelegramSettings';
import './SettingsPage.css';

type Tab = 'company' | 'menu' | 'stages' | 'sources' | 'fields' | 'taskTypes' | 'telegram' | 'audit';

export default function SettingsPage() {
  const { t } = useTranslation();
  const { can } = usePermissions();
  const [tab, setTab] = useState<Tab>('stages');
  // Меню өтмөгүндөгү «Воронка кошуу» — этаптар өтмөгүнө өтүп, кошуу терезесин ачат
  const [addPipeline, setAddPipeline] = useState(false);
  const tabs: Tab[] = ['stages', 'menu', 'sources', 'fields', 'taskTypes', 'company', 'telegram', ...(can('audit.view') ? (['audit'] as Tab[]) : [])];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{t('settings.title')}</h1>
          <p className="page-subtitle">{t('settings.subtitle')}</p>
        </div>
      </div>
      <Tabs value={tab} onChange={setTab} options={tabs.map((x) => ({ value: x, label: t(`settings.tabs.${x}`) }))} />
      {tab === 'company' && <CompanyTab />}
      {tab === 'stages' && <StagesSettings autoAdd={addPipeline} onAutoAdded={() => setAddPipeline(false)} />}
      {tab === 'menu' && <MenuSettings onAddPipeline={() => { setAddPipeline(true); setTab('stages'); }} />}
      {tab === 'sources' && <SourcesSettings />}
      {tab === 'fields' && <FieldsSettings />}
      {tab === 'taskTypes' && <TaskTypesSettings />}
      {tab === 'telegram' && <TelegramSettings />}
      {tab === 'audit' && <AuditTab />}
    </div>
  );
}

function CompanyTab() {
  const { t } = useTranslation();
  const toast = useToast();
  const { settings, loaded, reload } = useReference();
  const [form, setForm] = useState({ companyName: '', phone: '', address: '', autoAssign: false });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setForm({ companyName: settings.companyName, phone: settings.phone ?? '', address: settings.address ?? '', autoAssign: settings.autoAssign });
  }, [settings]);

  if (!loaded) return <Skeleton height={44} count={4} />;

  const save = async () => {
    setSaving(true);
    try {
      await settingsApi.update({ companyName: form.companyName, phone: form.phone || null, address: form.address || null, autoAssign: form.autoAssign });
      await reload();
      toast.success(t('common.saved'));
    } catch (e) {
      toast.error(e);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="card card-body settings-card">
      <div className="form-grid">
        <Field label={t('settings.companyName')} className="span-2">
          <input className="input" value={form.companyName} onChange={(e) => setForm({ ...form, companyName: e.target.value })} />
        </Field>
        <Field label={t('settings.phone')}>
          <input className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        </Field>
        <Field label={t('settings.address')}>
          <input className="input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        </Field>
      </div>
      <label className="setting-toggle">
        <span className="switch">
          <input type="checkbox" checked={form.autoAssign} onChange={(e) => setForm({ ...form, autoAssign: e.target.checked })} />
          <span />
        </span>
        <span>
          <strong>{t('settings.autoAssign')}</strong>
          <span className="small muted" style={{ display: 'block' }}>{t('settings.autoAssignHint')}</span>
        </span>
      </label>
      <div className="row" style={{ justifyContent: 'flex-end' }}>
        <button className="btn btn-primary" onClick={save} disabled={saving || form.companyName.trim().length < 2}>
          {t('common.save')}
        </button>
      </div>
    </section>
  );
}

function AuditTab() {
  const { t } = useTranslation();
  const [page, setPage] = useState(1);
  const { data, loading } = useAsync(() => settingsApi.audit({ page, pageSize: 30 }), [page]);
  return (
    <section className="card">
      <DataTable
        rows={data?.items ?? []}
        loading={loading}
        rowKey={(a) => a.id}
        page={page}
        pageSize={30}
        total={data?.total}
        onPageChange={setPage}
        columns={[
          { key: 'date', header: t('common.date'), render: (a) => <span className="num small">{formatDateTime(a.createdAt)}</span> },
          { key: 'user', header: t('settings.auditUser'), render: (a) => a.user?.name ?? '—' },
          { key: 'action', header: t('settings.auditAction'), render: (a) => <span className="small">{t(`auditAction.${a.action}`, { defaultValue: a.action })}</span> },
          { key: 'data', header: '', render: (a) => <span className="small muted ellipsis audit-data">{a.data ? JSON.stringify(a.data) : ''}</span> },
        ]}
      />
    </section>
  );
}
