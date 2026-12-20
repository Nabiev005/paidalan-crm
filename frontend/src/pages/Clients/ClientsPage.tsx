import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Search, UserPlus } from 'lucide-react';
import { clientsApi } from '../../services';
import { downloadFile } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useReference } from '../../hooks/useReference';
import { usePermissions } from '../../hooks/usePermissions';
import { useAuth } from '../../hooks/useAuth';
import { useClientCard } from '../../hooks/useClientCard';
import { useShift } from '../../hooks/useShift';
import { useToast } from '../../hooks/useToast';
import { Chips } from '../../components/ui/Form';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { SourceBadge, StageBadge } from '../../components/ui/StatusBadges';
import { KpiCard } from '../../components/ui/KpiCard';
import { ClientFormModal } from '../../components/client/ClientFormModal';
import { formatFieldValue } from '../../components/client/FieldInput';
import { formatDate, formatDateTime, formatNumber, formatPhone } from '../../utils/format';
import type { ClientListItem, RangePreset, WorkState } from '../../utils/types';
import './ClientsPage.css';
import { tn } from '../../i18n';

type KindFilter = 'ALL' | WorkState;
const PAGE_SIZE = 25;

export default function ClientsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { user } = useAuth();
  const { can } = usePermissions();
  const card = useClientCard();
  const { ensure } = useShift();
  const { activeStages, activePipelines, stagesOf, activeSources, activeFields, sellers } = useReference();
  const isRegistrar = user?.role === 'REGISTRAR';

  const [kind, setKind] = useState<KindFilter>('ALL');
  const [q, setQ] = useState('');
  const [pipelineId, setPipelineId] = useState('');
  const [stageId, setStageId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [preset, setPreset] = useState<RangePreset | ''>('');
  const [page, setPage] = useState(1);
  const [newOpen, setNewOpen] = useState(false);
  const query = useDebounce(q, 300);

  useEffect(() => setPage(1), [kind, query, pipelineId, stageId, sourceId, ownerId, preset]);

  const params = { q: query, kind: kind === 'ALL' ? undefined : kind, pipelineId, stageId, sourceId, ownerId, preset: preset || undefined };
  const { data, loading } = useAsync(() => clientsApi.list({ ...params, page, pageSize: PAGE_SIZE }), [JSON.stringify(params), page, card.version]);

  // Регистратор үчүн: бүгүн жана ушул айда канча каттады
  const stats = useAsync(
    () => (isRegistrar ? Promise.all([clientsApi.list({ preset: 'today', pageSize: 1 }), clientsApi.list({ preset: 'month', pageSize: 1 })]) : Promise.resolve(null)),
    [isRegistrar, card.version],
  );

  const listFields = useMemo(() => activeFields.filter((f) => f.showInList), [activeFields]);

  const exportExcel = async () => {
    try {
      await downloadFile('/clients/export', params, 'clients.xlsx');
    } catch (e) {
      toast.error(e);
    }
  };

  const columns: Column<ClientListItem>[] = [
    {
      key: 'name',
      header: t('client.name'),
      render: (c) => (
        <div>
          <div style={{ fontWeight: 500 }}>{c.name}</div>
          <div className="small muted num">{formatPhone(c.phone)}</div>
        </div>
      ),
    },
    { key: 'source', header: t('client.source'), render: (c) => <SourceBadge source={c.source} /> },
    { key: 'stage', header: t('client.stage'), render: (c) => <StageBadge stage={c.stage} /> },
    { key: 'owner', header: t('client.owner'), render: (c) => c.owner?.name ?? <span className="muted">{t('client.unassigned')}</span> },
    ...listFields.map<Column<ClientListItem>>((f) => ({
      key: `f_${f.id}`,
      header: tn(f.label),
      render: (c) => <span className={f.type === 'MONEY' ? 'num' : undefined}>{formatFieldValue(f, c.fields[f.id], t('common.yes'))}</span>,
    })),
    {
      key: 'task',
      header: t('clients.nextTask'),
      hidden: isRegistrar,
      render: (c) =>
        c.nextTask ? (
          <div className={`small ${new Date(c.nextTask.dueAt) < new Date() ? 'overdue-text' : ''}`}>
            <div className="ellipsis" style={{ maxWidth: 200 }}>{c.nextTask.title}</div>
            <div className="num">{formatDateTime(c.nextTask.dueAt)}</div>
          </div>
        ) : c.stage.kind === 'OPEN' ? (
          <span className="small" style={{ color: 'var(--color-warning)' }}>{t('pipeline.noTask')}</span>
        ) : (
          <span className="muted">—</span>
        ),
    },
    {
      key: 'created',
      header: t('client.registered'),
      render: (c) => (
        <div className="small">
          <div className="num">{formatDate(c.createdAt)}</div>
          {!isRegistrar && <div className="muted">{c.createdBy.name}</div>}
        </div>
      ),
    },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{isRegistrar ? t('clients.titleRegistrar') : t('clients.title')}</h1>
          <p className="page-subtitle">{isRegistrar ? t('clients.subtitleRegistrar') : t('clients.subtitle')}</p>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {can('clients.export') && (
            <button className="btn btn-secondary" onClick={exportExcel}>
              <Download size={18} /> {t('common.excel')}
            </button>
          )}
          {can('clients.create') && (
            <button className="btn btn-primary" onClick={() => ensure(() => setNewOpen(true))}>
              <UserPlus size={18} /> {t('nav.newClient')}
            </button>
          )}
        </div>
      </div>

      {isRegistrar && (
        <div className="kpi-grid kpi-grid-2">
          <KpiCard label={t('clients.registeredToday')} value={formatNumber(stats.data?.[0].total ?? 0)} icon={<UserPlus size={20} />} loading={stats.loading} />
          <KpiCard label={t('clients.registeredMonth')} value={formatNumber(stats.data?.[1].total ?? 0)} icon={<UserPlus size={20} />} tone="success" loading={stats.loading} />
        </div>
      )}

      <section className="card">
        <div className="card-body stack">
          {!isRegistrar && (
            <Chips
              value={kind}
              onChange={setKind}
              options={(['ALL', 'NEW', 'WORK', 'PROCESS', 'WON', 'LOST'] as const).map((k) => ({ value: k, label: t(`clients.kind.${k}`), count: data?.counts[k] }))}
            />
          )}
          <div className="toolbar" style={{ flexWrap: 'wrap' }}>
            <div className="input-icon">
              <Search size={18} />
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('clients.searchPlaceholder')} />
            </div>
            {!isRegistrar && activePipelines.length > 1 && (
              <select
                className="select clients-filter"
                value={pipelineId}
                onChange={(e) => {
                  setPipelineId(e.target.value);
                  setStageId('');
                }}
                aria-label={t('client.pipeline')}
              >
                <option value="">{t('clients.allPipelines')}</option>
                {activePipelines.map((p) => (
                  <option key={p.id} value={p.id}>
                    {tn(p.name)}
                  </option>
                ))}
              </select>
            )}
            {!isRegistrar && (
              <select className="select clients-filter" value={stageId} onChange={(e) => setStageId(e.target.value)} aria-label={t('client.stage')}>
                <option value="">{t('clients.allStages')}</option>
                {pipelineId || activePipelines.length < 2
                  ? (pipelineId ? stagesOf(pipelineId) : activeStages).map((s) => (
                      <option key={s.id} value={s.id}>
                        {tn(s.name)}
                      </option>
                    ))
                  : activePipelines.map((p) => (
                      <optgroup key={p.id} label={tn(p.name)}>
                        {stagesOf(p.id).map((s) => (
                          <option key={s.id} value={s.id}>
                            {tn(s.name)}
                          </option>
                        ))}
                      </optgroup>
                    ))}
              </select>
            )}
            <select className="select clients-filter" value={sourceId} onChange={(e) => setSourceId(e.target.value)} aria-label={t('client.source')}>
              <option value="">{t('clients.allSources')}</option>
              {activeSources.map((s) => (
                <option key={s.id} value={s.id}>
                  {tn(s.name)}
                </option>
              ))}
            </select>
            {can('clients.assign') && (
              <select className="select clients-filter" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label={t('client.owner')}>
                <option value="">{t('clients.allOwners')}</option>
                <option value="none">{t('client.unassigned')}</option>
                {sellers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            )}
            <select className="select clients-filter" value={preset} onChange={(e) => setPreset(e.target.value as RangePreset | '')} aria-label={t('client.registered')}>
              <option value="">{t('clients.anyTime')}</option>
              {(['today', 'week', 'month', 'year'] as const).map((p) => (
                <option key={p} value={p}>
                  {t(`clients.registeredIn.${p}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          rowKey={(c) => c.id}
          loading={loading}
          onRowClick={(c) => card.open(c.id)}
          page={page}
          pageSize={PAGE_SIZE}
          total={data?.total}
          onPageChange={setPage}
        />
      </section>

      <ClientFormModal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        onSaved={(c) => {
          card.bump();
          if (!isRegistrar) card.open(c.id);
        }}
      />
    </div>
  );
}
