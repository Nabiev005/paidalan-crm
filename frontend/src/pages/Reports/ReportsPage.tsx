import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Percent, Printer, Receipt, ShoppingBag, UserPlus, UserX, Wallet, XCircle } from 'lucide-react';
import { reportsApi } from '../../services';
import { downloadFile } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { useToast } from '../../hooks/useToast';
import { Tabs } from '../../components/ui/Form';
import { KpiCard } from '../../components/ui/KpiCard';
import { Skeleton } from '../../components/ui/Skeleton';
import { EmptyState } from '../../components/ui/EmptyState';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { PeriodPicker, rangeReady } from '../../components/PeriodPicker';
import { ColumnChart, RankBars, TrendChart } from '../../components/charts';
import { formatMoney, formatNumber, initials } from '../../utils/format';
import type { AnalyticsData, RangeParams, SellerStat, SourceStat } from '../../utils/types';
import './ReportsPage.css';
import { tn } from '../../i18n';

type Tab = 'overview' | 'sellers' | 'sources' | 'registrars';

const pct = (v: number) => `${String(v).replace('.', ',')}%`;

function ConversionCell({ value }: { value: number }) {
  return (
    <div className="conv-cell">
      <span className="num">{pct(value)}</span>
      <span className="progress" style={{ height: 6 }}>
        <span style={{ width: `${Math.min(100, value)}%` }} />
      </span>
    </div>
  );
}

export default function ReportsPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const [tab, setTab] = useState<Tab>('overview');
  const [range, setRange] = useState<RangeParams>({ preset: 'month' });
  const { data, loading } = useAsync(() => (rangeReady(range) ? reportsApi.analytics(range) : Promise.resolve(null)), [range.preset, range.from, range.to]);

  const exportSellers = async () => {
    try {
      await downloadFile('/reports/analytics/export', { ...range }, 'sellers.xlsx');
    } catch (e) {
      toast.error(e);
    }
  };

  return (
    <div className="page reports-page">
      <div className="page-header">
        <div>
          <h1>{t('reports.title')}</h1>
          <p className="page-subtitle">{t('reports.subtitle')}</p>
        </div>
        <div className="row no-print" style={{ gap: 8, flexWrap: 'wrap' }}>
          <PeriodPicker value={range} onChange={setRange} />
          <button className="btn btn-secondary" onClick={exportSellers}>
            <Download size={18} /> {t('common.excel')}
          </button>
          <button className="btn btn-secondary" onClick={() => window.print()}>
            <Printer size={18} /> {t('common.pdf')}
          </button>
        </div>
      </div>

      <div className="no-print">
        <Tabs
          value={tab}
          onChange={setTab}
          options={(['overview', 'sellers', 'sources', 'registrars'] as const).map((x) => ({ value: x, label: t(`reports.tabs.${x}`) }))}
        />
      </div>

      {!data ? (
        loading ? <Skeleton height={120} count={3} /> : <EmptyState title={t('dashboard.noData')} />
      ) : (
        <>
          {tab === 'overview' && <Overview data={data} />}
          {tab === 'sellers' && <Sellers rows={data.sellers} />}
          {tab === 'sources' && <Sources rows={data.sources} />}
          {tab === 'registrars' && <Registrars data={data} />}
        </>
      )}
    </div>
  );
}

function Overview({ data }: { data: AnalyticsData }) {
  const { t } = useTranslation();
  const s = data.summary;
  return (
    <>
      <div className="kpi-grid">
        <KpiCard label={t('dashboard.newClients')} value={formatNumber(s.newClients)} icon={<UserPlus size={20} />} />
        <KpiCard label={t('dashboard.sales')} value={formatNumber(s.sales)} icon={<ShoppingBag size={20} />} tone="success" />
        <KpiCard label={t('dashboard.revenue')} value={formatMoney(s.revenue)} icon={<Wallet size={20} />} />
        <KpiCard label={t('dashboard.conversion')} value={pct(s.conversion)} icon={<Percent size={20} />} tone="warning" hint={t('reports.conversionHint', { won: s.won, total: s.newClients })} />
      </div>
      <div className="kpi-grid">
        <KpiCard label={t('reports.averageCheck')} value={formatMoney(s.averageCheck)} icon={<Receipt size={20} />} />
        <KpiCard label={t('reports.lost')} value={formatNumber(s.lost)} icon={<XCircle size={20} />} tone="danger" />
        <KpiCard label={t('reports.unassigned')} value={formatNumber(s.unassigned)} icon={<UserX size={20} />} tone="warning" hint={t('reports.unassignedHint')} />
      </div>

      <div className="reports-grid">
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('dashboard.revenueTrend')}</span>
          </div>
          <div className="card-body">
            <TrendChart data={data.trend as never} dataKey="revenue" label={t('dashboard.revenue')} height={260} />
          </div>
        </section>
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('dashboard.clientsTrend')}</span>
          </div>
          <div className="card-body">
            <ColumnChart data={data.trend as never} dataKey="newClients" label={t('dashboard.newClients')} kind="count" height={260} />
          </div>
        </section>
      </div>

      <div className="reports-grid">
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('reports.topProducts')}</span>
          </div>
          <div className="card-body">
            {data.topProducts.length ? (
              <RankBars rows={data.topProducts.map((p) => ({ label: p.product, value: p.revenue, sub: t('dashboard.soldCount', { count: p.count }) }))} />
            ) : (
              <p className="muted small">{t('dashboard.noData')}</p>
            )}
          </div>
        </section>
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('reports.lostReasons')}</span>
          </div>
          <div className="card-body">
            {data.lostReasons.length ? (
              <RankBars kind="count" rows={data.lostReasons.map((r) => ({ label: tn(r.reason), value: r.count, color: 'var(--color-danger)' }))} />
            ) : (
              <p className="muted small">{t('dashboard.noData')}</p>
            )}
          </div>
        </section>
      </div>
    </>
  );
}

function Sellers({ rows }: { rows: SellerStat[] }) {
  const { t } = useTranslation();
  const columns: Column<SellerStat>[] = [
    {
      key: 'name',
      header: t('reports.seller'),
      render: (r) => (
        <div className="row" style={{ gap: 10 }}>
          <span className="avatar">{initials(r.name)}</span>
          <div>
            <div style={{ fontWeight: 500 }}>{r.name}</div>
            <div className="small muted">{t(`roles.${r.role}`)}</div>
          </div>
        </div>
      ),
    },
    { key: 'newClients', header: t('reports.cols.newClients'), align: 'right', render: (r) => <span className="num">{r.newClients}</span> },
    { key: 'won', header: t('reports.cols.won'), align: 'right', render: (r) => <span className="num text-success">{r.won}</span> },
    { key: 'lost', header: t('reports.cols.lost'), align: 'right', render: (r) => <span className="num text-danger">{r.lost}</span> },
    { key: 'conversion', header: t('reports.cols.conversion'), render: (r) => <ConversionCell value={r.conversion} /> },
    { key: 'sales', header: t('reports.cols.sales'), align: 'right', render: (r) => <span className="num">{r.sales}</span> },
    { key: 'revenue', header: t('reports.cols.revenue'), align: 'right', render: (r) => <strong className="num" style={{ fontWeight: 600 }}>{formatMoney(r.revenue)}</strong> },
    { key: 'avg', header: t('reports.cols.averageCheck'), align: 'right', render: (r) => <span className="num">{formatMoney(r.averageCheck)}</span> },
    { key: 'open', header: t('reports.cols.open'), align: 'right', render: (r) => <span className="num">{r.openClients}</span> },
    {
      key: 'tasks',
      header: t('reports.cols.tasks'),
      align: 'right',
      render: (r) => (
        <span className="num">
          {r.tasksDone}
          {r.tasksOverdue > 0 && <span className="overdue-text"> · {t('reports.overdueShort', { count: r.tasksOverdue })}</span>}
        </span>
      ),
    },
  ];
  return (
    <>
      <section className="card">
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />
      </section>
      <div className="reports-grid">
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('reports.revenueBySeller')}</span>
          </div>
          <div className="card-body">
            <RankBars rows={rows.map((r) => ({ label: r.name, value: r.revenue, sub: t('dashboard.soldCount', { count: r.sales }) }))} />
          </div>
        </section>
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('reports.conversionBySeller')}</span>
          </div>
          <div className="card-body">
            <ul className="list-plain stack-sm">
              {rows.map((r) => (
                <li key={r.id}>
                  <div className="row-between small" style={{ marginBottom: 4 }}>
                    <span>{r.name}</span>
                    <span className="num" style={{ fontWeight: 500 }}>
                      {pct(r.conversion)} <span className="muted">· {r.won}/{r.newClients}</span>
                    </span>
                  </div>
                  <div className="progress" style={{ height: 10 }}>
                    <span style={{ width: `${Math.max(2, Math.min(100, r.conversion))}%`, background: 'var(--color-success)' }} />
                  </div>
                </li>
              ))}
            </ul>
            <p className="small muted" style={{ marginTop: 12 }}>{t('reports.conversionExplain')}</p>
          </div>
        </section>
      </div>
    </>
  );
}

function Sources({ rows }: { rows: SourceStat[] }) {
  const { t } = useTranslation();
  const columns: Column<SourceStat>[] = [
    {
      key: 'name',
      header: t('client.source'),
      render: (r) => (
        <span className="source-tag" style={{ fontSize: 'var(--font-size-md)' }}>
          <span className="source-dot" style={{ background: r.color }} />
          {tn(r.name)}
        </span>
      ),
    },
    { key: 'leads', header: t('reports.cols.leads'), align: 'right', render: (r) => <span className="num">{r.leads}</span> },
    { key: 'won', header: t('reports.cols.won'), align: 'right', render: (r) => <span className="num text-success">{r.won}</span> },
    { key: 'conversion', header: t('reports.cols.conversion'), render: (r) => <ConversionCell value={r.conversion} /> },
    { key: 'revenue', header: t('reports.cols.revenue'), align: 'right', render: (r) => <strong className="num" style={{ fontWeight: 600 }}>{formatMoney(r.revenue)}</strong> },
  ];
  return (
    <>
      <section className="card">
        <DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />
      </section>
      <div className="reports-grid">
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('reports.leadsBySource')}</span>
          </div>
          <div className="card-body">
            <RankBars kind="count" rows={rows.map((r) => ({ label: tn(r.name), value: r.leads, color: r.color }))} />
          </div>
        </section>
        <section className="card">
          <div className="card-header">
            <span className="card-title">{t('reports.revenueBySource')}</span>
          </div>
          <div className="card-body">
            <RankBars rows={[...rows].sort((a, b) => b.revenue - a.revenue).map((r) => ({ label: tn(r.name), value: r.revenue, color: r.color }))} />
          </div>
        </section>
      </div>
    </>
  );
}

function Registrars({ data }: { data: AnalyticsData }) {
  const { t } = useTranslation();
  type Row = AnalyticsData['registrars'][number];
  const columns: Column<Row>[] = [
    {
      key: 'name',
      header: t('reports.employee'),
      render: (r) => (
        <div>
          <div style={{ fontWeight: 500 }}>{r.name}</div>
          <div className="small muted">{t(`roles.${r.role}`)}</div>
        </div>
      ),
    },
    { key: 'registered', header: t('reports.cols.registered'), align: 'right', render: (r) => <span className="num">{r.registered}</span> },
    { key: 'won', header: t('reports.cols.wonOfThem'), align: 'right', render: (r) => <span className="num text-success">{r.won}</span> },
    { key: 'conversion', header: t('reports.cols.conversion'), render: (r) => <ConversionCell value={r.conversion} /> },
  ];
  return (
    <section className="card">
      <div className="card-body">
        <p className="small muted">{t('reports.registrarsHint')}</p>
      </div>
      <DataTable columns={columns} rows={data.registrars} rowKey={(r) => r.id} />
    </section>
  );
}
