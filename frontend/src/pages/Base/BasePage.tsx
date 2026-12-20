import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BookOpenText, Download, PhoneCall, Search } from 'lucide-react';
import { baseApi } from '../../services';
import { downloadFile } from '../../services/api';
import { useAsync } from '../../hooks/useAsync';
import { useClientCard } from '../../hooks/useClientCard';
import { useDebounce } from '../../hooks/useDebounce';
import { usePermissions } from '../../hooks/usePermissions';
import { useReference } from '../../hooks/useReference';
import { useShift } from '../../hooks/useShift';
import { useToast } from '../../hooks/useToast';
import { ContactModal } from '../../components/client/ContactModal';
import { TimelineItem } from '../../components/client/ClientDrawer';
import { OutcomeBadge, STATUSES, STATUS_ICON } from '../../components/client/Outcome';
import { PeriodPicker, rangeReady } from '../../components/PeriodPicker';
import { DataTable, type Column } from '../../components/ui/DataTable';
import { EmptyState } from '../../components/ui/EmptyState';
import { Tabs } from '../../components/ui/Form';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDate, formatDateTime, formatMoney, formatNumber, formatPhone } from '../../utils/format';
import type { BaseClient, BaseStatus, JournalItem, RangeParams } from '../../utils/types';
import './BasePage.css';
import { tn } from '../../i18n';

const PAGE_SIZE = 25;
const KINDS = ['CONTACT', 'PURCHASE', 'STAGE_CHANGED', 'NOTE', 'CREATED'] as const;

export default function BasePage() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<'clients' | 'journal'>('clients');
  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>{t('base.title')}</h1>
          <p className="page-subtitle">{t('base.subtitle')}</p>
        </div>
        <Tabs value={tab} onChange={setTab} options={(['clients', 'journal'] as const).map((v) => ({ value: v, label: t(`base.tabs.${v}`) }))} />
      </div>
      {tab === 'clients' ? <Clients /> : <Journal />}
    </div>
  );
}

/** Бүт база бир тилкеде: канчасы сатылды, канчасы ойлонот, канчасы көтөрбөдү. Басылса, чыпкалайт */
function StatusBar({ counts, value, onChange }: { counts?: Record<BaseStatus, number>; value: BaseStatus | ''; onChange: (v: BaseStatus | '') => void }) {
  const { t } = useTranslation();
  const total = counts ? STATUSES.reduce((s, k) => s + counts[k], 0) : 0;
  return (
    <section className="card card-pad stack">
      <h2 className="base-total">{t('base.total', { count: total })}</h2>
      <div className="base-bar" aria-hidden="true">
        {counts && STATUSES.filter((s) => counts[s]).map((s) => <span key={s} className={`oc-${s} ${value && value !== s ? 'dim' : ''}`} style={{ flexGrow: counts[s] }} />)}
      </div>
      <div className="base-statuses">
        {STATUSES.map((s) => {
          const Icon = STATUS_ICON[s];
          return (
            <button key={s} type="button" aria-pressed={value === s} className={`base-status oc-${s} ${value === s ? 'active' : ''}`} onClick={() => onChange(value === s ? '' : s)}>
              <span className="base-status-name">
                <Icon size={16} /> {t(`outcome.${s}`)}
              </span>
              <span className="base-status-count num">{counts ? formatNumber(counts[s]) : '–'}</span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

/** Кардардын акыркы сөзү: албай койсо, себеби; сатып алса, эмне алганы */
function Said({ c }: { c: BaseClient }) {
  const { t } = useTranslation();
  if (c.status === 'SOLD' && c.lastPurchase) {
    return (
      <div className="base-said">
        {t('base.bought', { product: c.lastPurchase.product })} <strong className="num">{formatMoney(c.purchaseTotal)}</strong>
      </div>
    );
  }
  const text = (c.status === 'REFUSED' && c.lostReason ? tn(c.lostReason) : null) ?? (c.lastContact ? c.lastContact.text : c.note);
  return text ? <div className="base-said">{text}</div> : <span className="muted">—</span>;
}

function Clients() {
  const { t } = useTranslation();
  const toast = useToast();
  const card = useClientCard();
  const { can } = usePermissions();
  const { sellers, activeSources } = useReference();
  const [status, setStatus] = useState<BaseStatus | ''>('');
  const [q, setQ] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [sourceId, setSourceId] = useState('');
  const [page, setPage] = useState(1);
  const [contact, setContact] = useState<BaseClient | null>(null);
  const { ensure } = useShift();
  const query = useDebounce(q, 300);

  useEffect(() => setPage(1), [status, query, ownerId, sourceId]);

  const params = { q: query, status, ownerId, sourceId };
  const { data, loading } = useAsync(() => baseApi.list({ ...params, page, pageSize: PAGE_SIZE }), [JSON.stringify(params), page, card.version]);

  const exportExcel = async () => {
    try {
      await downloadFile('/base/export', params, 'base.xlsx');
    } catch (e) {
      toast.error(e);
    }
  };

  const columns: Column<BaseClient>[] = [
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
    { key: 'status', header: t('base.status'), render: (c) => <OutcomeBadge status={c.status} /> },
    { key: 'said', header: t('base.said'), render: (c) => <Said c={c} /> },
    {
      key: 'contacts',
      header: t('base.contacts'),
      render: (c) =>
        c.lastContact ? (
          <div className="small">
            <div className="num">{formatDateTime(c.lastContact.createdAt)}</div>
            <div className="muted">{t('base.contactTimes', { count: c.contactCount })}</div>
          </div>
        ) : (
          <span className="small muted">{t('base.noContacts')}</span>
        ),
    },
    { key: 'owner', header: t('client.owner'), render: (c) => c.owner?.name ?? <span className="muted">{t('client.unassigned')}</span> },
    {
      key: 'write',
      header: '',
      align: 'right',
      render: (c) => (
        <button
          className="btn btn-soft btn-sm"
          onClick={(e) => {
            e.stopPropagation();
            ensure(() => setContact(c));
          }}
        >
          <PhoneCall size={16} /> {t('base.write')}
        </button>
      ),
    },
  ];

  return (
    <>
      <StatusBar counts={data?.counts} value={status} onChange={setStatus} />
      <section className="card">
        <div className="card-body toolbar">
          <div className="input-icon">
            <Search size={18} />
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('clients.searchPlaceholder')} />
          </div>
          {can('clients.assign') && (
            <select className="select base-filter" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label={t('client.owner')}>
              <option value="">{t('clients.allOwners')}</option>
              <option value="none">{t('client.unassigned')}</option>
              {sellers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          )}
          <select className="select base-filter" value={sourceId} onChange={(e) => setSourceId(e.target.value)} aria-label={t('client.source')}>
            <option value="">{t('clients.allSources')}</option>
            {activeSources.map((s) => (
              <option key={s.id} value={s.id}>
                {tn(s.name)}
              </option>
            ))}
          </select>
          {can('clients.export') && (
            <button className="btn btn-secondary" onClick={exportExcel}>
              <Download size={18} /> {t('common.excel')}
            </button>
          )}
        </div>
        <DataTable
          columns={columns}
          rows={data?.items ?? []}
          rowKey={(c) => c.id}
          loading={loading}
          onRowClick={(c) => card.open(c.id)}
          empty={<EmptyState title={t('base.empty')} text={t('base.emptyHint')} />}
          page={page}
          pageSize={PAGE_SIZE}
          total={data?.total}
          onPageChange={setPage}
        />
      </section>
      <ContactModal client={contact} onClose={() => setContact(null)} onDone={card.bump} />
    </>
  );
}

function Journal() {
  const { t } = useTranslation();
  const card = useClientCard();
  const { can } = usePermissions();
  const { staff } = useReference();
  const [range, setRange] = useState<RangeParams>({ preset: 'week' });
  const [kind, setKind] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const query = useDebounce(q, 300);

  useEffect(() => setPage(1), [range.preset, range.from, range.to, kind, ownerId, query]);

  const params = { ...range, kind, ownerId, q: query };
  const { data, loading } = useAsync(
    () => (rangeReady(range) ? baseApi.journal({ ...params, page, pageSize: 50 }) : Promise.resolve(null)),
    [JSON.stringify(params), page, card.version],
  );
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  const days = useMemo(() => {
    const map = new Map<string, JournalItem[]>();
    for (const item of data?.items ?? []) {
      const key = formatDate(item.createdAt);
      map.set(key, [...(map.get(key) ?? []), item]);
    }
    return [...map];
  }, [data]);

  return (
    <>
      <div className="toolbar">
        <PeriodPicker value={range} onChange={setRange} />
        <div className="input-icon">
          <Search size={18} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('clients.searchPlaceholder')} />
        </div>
        <select className="select base-filter" value={kind} onChange={(e) => setKind(e.target.value)} aria-label={t('base.allKinds')}>
          <option value="">{t('base.allKinds')}</option>
          {KINDS.map((k) => (
            <option key={k} value={k}>
              {t(`base.kind.${k}`)}
            </option>
          ))}
        </select>
        {can('clients.assign') && (
          <select className="select base-filter" value={ownerId} onChange={(e) => setOwnerId(e.target.value)} aria-label={t('base.allStaff')}>
            <option value="">{t('base.allStaff')}</option>
            {staff.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        )}
      </div>
      {!data && loading ? (
        <Skeleton height={64} count={5} />
      ) : !days.length ? (
        <section className="card">
          <EmptyState icon={<BookOpenText size={26} />} title={t('base.journalEmpty')} text={t('base.journalEmptyHint')} />
        </section>
      ) : (
        days.map(([day, items]) => (
          <section key={day} className="base-day">
            <h2 className="num">{day}</h2>
            <div className="card card-pad">
              <ul className="timeline">
                {items.map((a) => (
                  <TimelineItem key={a.id} a={a} client={a.client} onOpen={() => card.open(a.client.id)} />
                ))}
              </ul>
            </div>
          </section>
        ))
      )}
      {pages > 1 && (
        <div className="row" style={{ justifyContent: 'center' }}>
          <button className="btn btn-secondary btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
            {t('common.prev')}
          </button>
          <span className="small muted">{t('common.page', { page, pages })}</span>
          <button className="btn btn-secondary btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>
            {t('common.nextPage')}
          </button>
        </div>
      )}
    </>
  );
}
