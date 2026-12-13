import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Download, Repeat, Search, ShoppingBag, Users, Wallet, Receipt } from 'lucide-react';
import { purchasesApi } from '../../services';
import { downloadFile } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { useDebounce } from '../../hooks/useDebounce';
import { useReference } from '../../hooks/useReference';
import { usePermissions } from '../../hooks/usePermissions';
import { useClientCard } from '../../hooks/useClientCard';
import { useToast } from '../../hooks/useToast';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { KpiCard } from '../../components/ui/KpiCard';
import { Badge } from '../../components/ui/Badge';
import { SourceBadge } from '../../components/ui/StatusBadges';
import { PeriodPicker, rangeReady } from '../../components/PeriodPicker';
import { formatDate, formatMoney, formatNumber, formatPhone } from '../../utils/format';
import type { PurchaseRow, RangeParams } from '../../utils/types';

const PAGE_SIZE = 25;

export default function PurchasedPage() {
  const { t } = useTranslation();
  const toast = useToast();
  const { can } = usePermissions();
  const card = useClientCard();
  const { sellers, activeSources } = useReference();
  const [range, setRange] = useState<RangeParams>({ preset: 'month' });
  const [q, setQ] = useState('');
  const [sellerId, setSellerId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounce(q, 300);

  useEffect(() => setPage(1), [range.preset, range.from, range.to, query, sellerId, sourceId]);

  const params = { ...range, q: query, sellerId, sourceId };
  const ready = rangeReady(range);
  const { data, loading } = useAsync(() => (ready ? purchasesApi.list({ ...params, page, pageSize: PAGE_SIZE }) : Promise.resolve(null)), [JSON.stringify(params), page, card.version]);
  const s = data?.summary;

  const exportExcel = async () => {
    try {
      await downloadFile('/purchases/export', params, 'purchases.xlsx');
    } catch (e) {
      toast.error(e);
    }
  };

  const columns: Column<PurchaseRow>[] = [
    { key: 'date', header: t('purchase.date'), render: (p) => <span className="num">{formatDate(p.purchasedAt)}</span> },
    {
      key: 'client',
      header: t('client.name'),
      render: (p) => (
        <div>
          <div className="row" style={{ gap: 6 }}>
            <span style={{ fontWeight: 500 }}>{p.client.name}</span>
            {p.client._count.purchases > 1 && (
              <Badge tone="brand">
                <Repeat size={12} /> {p.client._count.purchases}
              </Badge>
            )}
          </div>
          <div className="small muted num">{formatPhone(p.client.phone)}</div>
        </div>
      ),
    },
    { key: 'product', header: t('purchase.product'), render: (p) => <span className="ellipsis" style={{ display: 'inline-block', maxWidth: 280 }}>{p.product}</span> },
    { key: 'amount', header: t('purchase.amount'), align: 'right', render: (p) => <strong className="num" style={{ fontWeight: 600 }}>{formatMoney(p.amount)}</strong> },
    { key: 'payment', header: t('purchase.payment'), render: (p) => p.paymentMethod ?? <span className="muted">—</span> },
    { key: 'seller', header: t('client.owner'), render: (p) => p.seller.name },
    { key: 'source', header: t('client.source'), render: (p) => <SourceBadge source={p.client.source} /> },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{t('purchased.title')}</h1>
          <p className="page-subtitle">{t('purchased.subtitle')}</p>
        </div>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <PeriodPicker value={range} onChange={setRange} />
          {can('clients.export') && (
            <button className="btn btn-secondary" onClick={exportExcel}>
              <Download size={18} /> {t('common.excel')}
            </button>
          )}
        </div>
      </div>

      <div className="kpi-grid">
        <KpiCard label={t('purchased.count')} value={formatNumber(s?.count ?? 0)} icon={<ShoppingBag size={20} />} loading={loading && !data} />
        <KpiCard label={t('purchased.revenue')} value={formatMoney(s?.revenue ?? 0)} icon={<Wallet size={20} />} tone="success" loading={loading && !data} />
        <KpiCard label={t('purchased.average')} value={formatMoney(s?.average ?? 0)} icon={<Receipt size={20} />} tone="warning" loading={loading && !data} />
        <KpiCard label={t('purchased.clients')} value={formatNumber(s?.clients ?? 0)} icon={<Users size={20} />} loading={loading && !data} />
      </div>

      <section className="card">
        <div className="card-body">
          <div className="toolbar" style={{ flexWrap: 'wrap' }}>
            <div className="input-icon">
              <Search size={18} />
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('purchased.searchPlaceholder')} />
            </div>
            {can('clients.assign') && (
              <select className="select" style={{ width: 200 }} value={sellerId} onChange={(e) => setSellerId(e.target.value)} aria-label={t('client.owner')}>
                <option value="">{t('clients.allOwners')}</option>
                {sellers.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </select>
            )}
            <select className="select" style={{ width: 200 }} value={sourceId} onChange={(e) => setSourceId(e.target.value)} aria-label={t('client.source')}>
              <option value="">{t('clients.allSources')}</option>
              {activeSources.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          rowKey={(p) => p.id}
          loading={loading}
          onRowClick={(p) => card.open(p.client.id)}
          page={page}
          pageSize={PAGE_SIZE}
          total={data?.total}
          onPageChange={setPage}
        />
      </section>
    </div>
  );
}
