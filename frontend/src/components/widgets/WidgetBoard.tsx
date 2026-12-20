import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowLeft, ArrowRight, Plus, Trash2 } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useClientCard } from '../../hooks/useClientCard';
import { useReference } from '../../hooks/useReference';
import { KpiCard } from '../ui/KpiCard';
import { Skeleton } from '../ui/Skeleton';
import { EmptyState } from '../ui/EmptyState';
import { Modal } from '../ui/Modal';
import { SourceBadge, StageBadge } from '../ui/StatusBadges';
import { ColumnChart, RankBars, TrendChart } from '../charts';
import { TaskTypeIcon } from '../client/TaskTypeIcon';
import { formatDateTime, formatMoney, formatNumber, formatPhone, initials, onDark } from '../../utils/format';
import type { AnalyticsData, DashboardData, ReportFilters, Widget, WidgetSize, WidgetType } from '../../utils/types';
import { newWidget, SIZE_LABEL, WIDGET_GROUPS, WIDGETS } from './catalog';
import './widgets.css';
import { useMenu } from '../../hooks/useMenu';
import { tn } from '../../i18n';

interface BoardProps {
  widgets: Widget[];
  data: DashboardData | null;
  analytics: AnalyticsData | null;
  loading: boolean;
  /** Бет боюнча чыпкалар (мисалы, отчет бетиндеги воронка) */
  filters?: ReportFilters;
  /** Түзөтүү режими: берилсе, виджеттерди жылдырып, өлчөмүн өзгөртүп, өчүрүүгө болот */
  onChange?: (widgets: Widget[]) => void;
}

const pct = (v: number) => `${String(v).replace('.', ',')}%`;

/** Виджеттердин тору (12 мамыча). Админдин жөндөөсү боюнча тизилет */
export function WidgetBoard({ widgets, data, analytics, loading, filters, onChange }: BoardProps) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [adding, setAdding] = useState(false);
  const editing = !!onChange;
  const isAdmin = user?.role === 'ADMIN';
  // Анализ виджеттерин админ гана көрөт; түзөтүүдө админге баары көрүнөт
  const shown = widgets.filter((w) => WIDGETS[w.type] && (isAdmin || !WIDGETS[w.type].adminOnly));

  const update = (id: string, patch: Partial<Widget>) => onChange?.(widgets.map((w) => (w.id === id ? { ...w, ...patch } : w)));
  const move = (id: string, dir: -1 | 1) => {
    const i = widgets.findIndex((w) => w.id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= widgets.length) return;
    const next = [...widgets];
    [next[i], next[j]] = [next[j], next[i]];
    onChange?.(next);
  };

  if (!shown.length && !editing) {
    return <EmptyState title={t('widget.emptyTitle')} text={isAdmin ? t('widget.emptyAdmin') : undefined} />;
  }

  return (
    <>
      <div className={`wgrid ${editing ? 'editing' : ''}`}>
        {shown.map((w, i) => (
          <div key={w.id} className={`wcell w-${w.size}`}>
            {editing && (
              <WidgetControls
                widget={w}
                first={i === 0}
                last={i === shown.length - 1}
                onMove={(d) => move(w.id, d)}
                onSize={(size) => update(w.id, { size })}
                onPipeline={(pipelineId) => update(w.id, { options: pipelineId ? { pipelineId } : undefined })}
                onRemove={() => onChange?.(widgets.filter((x) => x.id !== w.id))}
              />
            )}
            <WidgetView widget={w} data={data} analytics={analytics} loading={loading} filters={filters} />
          </div>
        ))}
        {editing && (
          <button type="button" className="wcell w-3 wadd" onClick={() => setAdding(true)}>
            <Plus size={22} />
            <span>{t('widget.add')}</span>
          </button>
        )}
      </div>
      {editing && (
        <AddWidgetModal
          open={adding}
          onClose={() => setAdding(false)}
          onAdd={(type) => {
            onChange?.([...widgets, newWidget(type)]);
            setAdding(false);
          }}
        />
      )}
    </>
  );
}

function WidgetControls({
  widget,
  first,
  last,
  onMove,
  onSize,
  onPipeline,
  onRemove,
}: {
  widget: Widget;
  first: boolean;
  last: boolean;
  onMove: (dir: -1 | 1) => void;
  onSize: (size: WidgetSize) => void;
  onPipeline: (id: string) => void;
  onRemove: () => void;
}) {
  const { t } = useTranslation();
  const { activePipelines } = useReference();
  const meta = WIDGETS[widget.type];
  return (
    <div className="wcontrols" role="toolbar" aria-label={t(`widget.${widget.type}`)}>
      <button type="button" className="wbtn" onClick={() => onMove(-1)} disabled={first} title={t('widget.moveBack')} aria-label={t('widget.moveBack')}>
        <ArrowLeft size={15} />
      </button>
      <button type="button" className="wbtn" onClick={() => onMove(1)} disabled={last} title={t('widget.moveForward')} aria-label={t('widget.moveForward')}>
        <ArrowRight size={15} />
      </button>
      <div className="wsizes" role="group" aria-label={t('widget.size')}>
        {meta.sizes.map((s) => (
          <button key={s} type="button" className={widget.size === s ? 'on' : ''} onClick={() => onSize(s)} title={t('widget.sizeTitle', { size: SIZE_LABEL[s] })}>
            {SIZE_LABEL[s]}
          </button>
        ))}
      </div>
      {widget.type === 'funnel' && activePipelines.length > 1 && (
        <select className="wselect" value={widget.options?.pipelineId ?? ''} onChange={(e) => onPipeline(e.target.value)} aria-label={t('client.pipeline')}>
          <option value="">{t('widget.pagePipeline')}</option>
          {activePipelines.map((p) => (
            <option key={p.id} value={p.id}>
              {tn(p.name)}
            </option>
          ))}
        </select>
      )}
      <button type="button" className="wbtn danger" onClick={onRemove} title={t('common.remove')} aria-label={t('common.remove')}>
        <Trash2 size={15} />
      </button>
    </div>
  );
}

function AddWidgetModal({ open, onClose, onAdd }: { open: boolean; onClose: () => void; onAdd: (type: WidgetType) => void }) {
  const { t } = useTranslation();
  const types = Object.keys(WIDGETS) as WidgetType[];
  return (
    <Modal open={open} onClose={onClose} title={t('widget.addTitle')} width={720}>
      <div className="stack">
        {WIDGET_GROUPS.map((g) => (
          <div key={g}>
            <div className="section-title" style={{ marginBottom: 8 }}>
              {t(`widget.group.${g}`)}
            </div>
            <div className="wcatalog">
              {types
                .filter((type) => WIDGETS[type].group === g)
                .map((type) => {
                  const Icon = WIDGETS[type].icon;
                  return (
                    <button key={type} type="button" className="wcatalog-item" onClick={() => onAdd(type)}>
                      <span className="wcatalog-icon">
                        <Icon size={18} />
                      </span>
                      <span className="grow">
                        <strong>{t(`widget.${type}`)}</strong>
                        <span className="small muted">{t(`widget.${type}Hint`)}</span>
                      </span>
                    </button>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </Modal>
  );
}

function Card({ title, action, children, flush }: { title: string; action?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="card wcard">
      <div className="card-header">
        <span className="card-title">{title}</span>
        {action}
      </div>
      {flush ? children : <div className="card-body">{children}</div>}
    </section>
  );
}

/** Бир виджеттин мазмуну */
function WidgetView({ widget, data, analytics, loading, filters }: { widget: Widget; data: DashboardData | null; analytics: AnalyticsData | null; loading: boolean; filters?: ReportFilters }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { canOpen } = useMenu();
  const card = useClientCard();
  const first = loading && !data;
  const k = data?.kpis;
  const title = t(`widget.${widget.type}`);

  switch (widget.type) {
    case 'kpi_newClients':
      return <KpiCard label={title} value={formatNumber(k?.newClients.value ?? 0)} icon={<UserIcon type={widget.type} />} change={k?.newClients.change} changeLabel={t('dashboard.vsPrev')} loading={first} />;
    case 'kpi_sales':
      return <KpiCard label={title} value={formatNumber(k?.sales.value ?? 0)} icon={<UserIcon type={widget.type} />} tone="success" change={k?.sales.change} changeLabel={t('dashboard.vsPrev')} loading={first} />;
    case 'kpi_revenue':
      return <KpiCard label={title} value={formatMoney(k?.revenue.value ?? 0)} icon={<UserIcon type={widget.type} />} change={k?.revenue.change} changeLabel={t('dashboard.vsPrev')} loading={first} />;
    case 'kpi_conversion':
      return (
        <KpiCard
          label={title}
          value={pct(k?.conversion.value ?? 0)}
          icon={<UserIcon type={widget.type} />}
          tone="warning"
          hint={k ? t('dashboard.conversionHint', { change: `${(k.conversion.change ?? 0) > 0 ? '+' : ''}${String(k.conversion.change ?? 0).replace('.', ',')}` }) : undefined}
          loading={first}
        />
      );
    case 'trend_revenue':
      return <Card title={title}>{data ? <TrendChart data={data.trend as never} dataKey="revenue" label={t('dashboard.revenue')} height={240} /> : <Skeleton height={240} />}</Card>;
    case 'trend_newClients':
      return <Card title={title}>{data ? <ColumnChart data={data.trend as never} dataKey="newClients" label={t('dashboard.newClients')} kind="count" height={220} /> : <Skeleton height={220} />}</Card>;
    case 'trend_sales':
      return <Card title={title}>{data ? <ColumnChart data={data.trend as never} dataKey="sales" label={t('dashboard.sales')} kind="count" height={220} color="var(--color-success)" /> : <Skeleton height={220} />}</Card>;
    case 'funnel': {
      const wanted = widget.options?.pipelineId ?? filters?.pipelineId ?? null;
      const funnel = data?.funnels.find((f) => f.id === wanted) ?? data?.funnels[0];
      const max = Math.max(1, ...(funnel?.stages.map((s) => s.count) ?? [0]));
      const multi = (data?.funnels.length ?? 0) > 1;
      return (
        <Card title={multi && funnel ? `${title}: ${tn(funnel.name)}` : title}>
          {funnel ? (
            <ul className="funnel">
              {funnel.stages.map((s) => (
                <li key={s.id} className={canOpen(`pipeline:${funnel.id}`) ? 'is-link' : undefined} {...(canOpen(`pipeline:${funnel.id}`) && { onClick: () => navigate(`/pipeline/${funnel.id}`), title: t('dashboard.openPipeline') })}>
                  <span className="funnel-label ellipsis">{tn(s.name)}</span>
                  <span className="funnel-bar">
                    <span style={{ width: `${Math.max(3, (s.count / max) * 100)}%`, background: onDark(s.color) }} />
                  </span>
                  <span className="funnel-count num">{s.count}</span>
                </li>
              ))}
            </ul>
          ) : (
            <Skeleton height={18} count={6} />
          )}
          <p className="small muted" style={{ marginTop: 12 }}>
            {t('dashboard.funnelHint')}
          </p>
        </Card>
      );
    }
    case 'sources':
      return (
        <Card title={title}>
          {data?.sources.length ? (
            <RankBars kind="count" rows={data.sources.map((s) => ({ label: tn(s.name), value: s.leads, color: s.color, sub: t('dashboard.wonShort', { count: s.won }) }))} />
          ) : data ? (
            <p className="muted small">{t('dashboard.noData')}</p>
          ) : (
            <Skeleton height={18} count={5} />
          )}
        </Card>
      );
    case 'top_products':
      return (
        <Card title={title}>
          {data?.topProducts.length ? (
            <ol className="list-plain top-list">
              {data.topProducts.map((p, i) => (
                <li key={p.product}>
                  <span className="top-rank">{i + 1}</span>
                  <div className="grow" style={{ minWidth: 0 }}>
                    <div className="ellipsis" style={{ fontWeight: 500 }}>
                      {p.product}
                    </div>
                    <div className="small muted">{t('dashboard.soldCount', { count: p.count })}</div>
                  </div>
                  <span className="num small" style={{ fontWeight: 500 }}>
                    {formatMoney(p.revenue)}
                  </span>
                </li>
              ))}
            </ol>
          ) : data ? (
            <p className="muted small">{t('dashboard.noData')}</p>
          ) : (
            <Skeleton height={16} count={4} />
          )}
        </Card>
      );
    case 'tasks':
      return (
        <Card
          title={title}
          action={
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/tasks')}>
              {t('dashboard.allTasks')}
            </button>
          }
        >
          <div className="stack-sm">
            {!!data?.tasks.overdue && (
              <button className="alert alert-danger" style={{ cursor: 'pointer', textAlign: 'left' }} onClick={() => navigate('/tasks?status=overdue')}>
                <AlertTriangle size={18} />
                <span>{t('dashboard.overdueTasks', { count: data.tasks.overdue })}</span>
              </button>
            )}
            {data?.tasks.upcoming.length ? (
              <ul className="list-plain mini-tasks">
                {data.tasks.upcoming.map((task) => (
                  <li key={task.id} onClick={() => task.client && card.open(task.client.id)}>
                    <TaskTypeIcon icon={task.type?.icon} />
                    <div className="grow" style={{ minWidth: 0 }}>
                      <div className="ellipsis" style={{ fontWeight: 500 }}>
                        {task.title}
                      </div>
                      <div className={`small ${new Date(task.dueAt) < new Date() ? 'overdue-text' : 'muted'}`}>
                        {formatDateTime(task.dueAt)} · {task.client?.name}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            ) : data ? (
              <p className="muted small">{t('task.empty')}</p>
            ) : (
              <Skeleton height={16} count={4} />
            )}
          </div>
        </Card>
      );
    case 'recent_clients':
      return (
        <Card
          title={title}
          flush
          action={
            <button className="btn btn-ghost btn-sm" onClick={() => navigate('/clients')}>
              {t('dashboard.allClients')}
            </button>
          }
        >
          <div className="table-wrap" style={{ marginTop: 12 }}>
            <table className="table">
              <tbody>
                {(data?.recent ?? []).map((c) => (
                  <tr key={c.id} className="clickable" onClick={() => card.open(c.id)}>
                    <td>
                      <div style={{ fontWeight: 500 }}>{c.name}</div>
                      <div className="small muted num">{formatPhone(c.phone)}</div>
                    </td>
                    <td>
                      <SourceBadge source={c.source} />
                    </td>
                    <td>
                      <StageBadge stage={c.stage} />
                    </td>
                    <td className="small muted">{c.owner?.name ?? t('client.unassigned')}</td>
                    <td className="small muted num align-right">{formatDateTime(c.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {first && (
              <div className="card-body">
                <Skeleton height={16} count={5} />
              </div>
            )}
          </div>
        </Card>
      );
    case 'sellers':
      return (
        <Card title={title} flush>
          {analytics ? (
            <div className="table-wrap" style={{ marginTop: 12 }}>
              <table className="table">
                <thead>
                  <tr>
                    <th>{t('reports.seller')}</th>
                    <th className="align-right">{t('reports.cols.newClients')}</th>
                    <th className="align-right">{t('reports.cols.won')}</th>
                    <th className="align-right">{t('reports.cols.conversion')}</th>
                    <th className="align-right">{t('reports.cols.revenue')}</th>
                    <th className="align-right">{t('reports.cols.open')}</th>
                  </tr>
                </thead>
                <tbody>
                  {analytics.sellers.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="row" style={{ gap: 10 }}>
                          <span className="avatar" style={{ width: 32, height: 32, fontSize: 12 }}>
                            {initials(r.name)}
                          </span>
                          <span style={{ fontWeight: 500 }}>{r.name}</span>
                        </div>
                      </td>
                      <td className="num align-right">{r.newClients}</td>
                      <td className="num align-right text-success">{r.won}</td>
                      <td className="num align-right">{pct(r.conversion)}</td>
                      <td className="num align-right" style={{ fontWeight: 600 }}>
                        {formatMoney(r.revenue)}
                      </td>
                      <td className="num align-right">
                        {r.openClients}
                        {r.tasksOverdue > 0 && <span className="overdue-text"> · {t('reports.overdueShort', { count: r.tasksOverdue })}</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="card-body">
              <Skeleton height={16} count={4} />
            </div>
          )}
        </Card>
      );
    case 'registrars':
      return (
        <Card title={title}>
          {analytics?.registrars.length ? (
            <RankBars kind="count" rows={analytics.registrars.map((r) => ({ label: r.name, value: r.registered, sub: t('widget.registrarsSub', { won: r.won, conversion: pct(r.conversion) }) }))} />
          ) : analytics ? (
            <p className="muted small">{t('dashboard.noData')}</p>
          ) : (
            <Skeleton height={18} count={4} />
          )}
        </Card>
      );
    case 'lost_reasons':
      return (
        <Card title={title}>
          {analytics?.lostReasons.length ? (
            <RankBars kind="count" rows={analytics.lostReasons.map((r) => ({ label: tn(r.reason), value: r.count, color: 'var(--color-danger)' }))} />
          ) : analytics ? (
            <p className="muted small">{t('dashboard.noData')}</p>
          ) : (
            <Skeleton height={18} count={4} />
          )}
        </Card>
      );
    default:
      return null;
  }
}

function UserIcon({ type }: { type: WidgetType }) {
  const Icon = WIDGETS[type].icon;
  return <Icon size={20} />;
}
