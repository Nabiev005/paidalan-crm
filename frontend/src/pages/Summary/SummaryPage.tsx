import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Printer, TrendingDown, TrendingUp } from 'lucide-react';
import { reportsApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useReference } from '../../hooks/useReference';
import { STATUS_ICON, STATUSES } from '../../components/client/Outcome';
import { ColumnChart, RankBars } from '../../components/charts';
import { PeriodPicker, rangeReady } from '../../components/PeriodPicker';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDate, formatDateTime, formatMoney, formatNumber } from '../../utils/format';
import type { ContactOutcome, RangeParams, SummaryData } from '../../utils/types';
import './SummaryPage.css';

export default function SummaryPage() {
  const { t } = useTranslation();
  const { settings } = useReference();
  const [range, setRange] = useState<RangeParams>({ preset: 'month' });
  const { data, loading, error } = useAsync(() => (rangeReady(range) ? reportsApi.summary(range) : Promise.resolve(null)), [range.preset, range.from, range.to]);

  return (
    <div className="page">
      <div className="page-header no-print">
        <h1>{t('summary.title')}</h1>
        <div className="row wrap" style={{ gap: 8 }}>
          <PeriodPicker value={range} onChange={setRange} />
          <button className="btn btn-secondary" onClick={() => window.print()} disabled={!data}>
            <Printer size={18} /> {t('common.pdf')}
          </button>
        </div>
      </div>
      {data ? <Sheet data={data} company={settings?.companyName ?? ''} /> : loading ? <Skeleton height={140} count={3} /> : <EmptyState title={t(error ? 'errors.generic' : 'dashboard.noData')} />}
    </div>
  );
}

/** goodWhenUp = false: «Албай койду» көбөйсө, бул жакшы эмес */
function Change({ value, goodWhenUp = true }: { value: number | null; goodWhenUp?: boolean }) {
  if (value === null || value === 0) return null;
  const good = value > 0 === goodWhenUp;
  return (
    <span className={`sheet-change num ${good ? 'text-success' : 'text-danger'}`}>
      {value > 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
      {value > 0 ? '+' : '−'}
      {String(Math.abs(value)).replace('.', ',')}%
    </span>
  );
}

function Section({ title, aside, children, half }: { title: string; aside?: ReactNode; children: ReactNode; half?: boolean }) {
  return (
    <section className={`sheet-section ${half ? 'half' : ''}`}>
      <div className="sheet-section-head">
        <h2>{title}</h2>
        {aside && <span className="small muted">{aside}</span>}
      </div>
      {children}
    </section>
  );
}

/** Бир баракка баткан эсеп: экранда да, кагазда да бирдей көрүнөт */
function Sheet({ data, company }: { data: SummaryData; company: string }) {
  const { t } = useTranslation();
  const { money, base, cash } = data;
  const contacts = STATUSES.filter((s): s is ContactOutcome => s !== 'NONE' && s !== 'SOLD')
    .map((s) => ({ status: s, count: base.contacts[s] ?? 0 }))
    .filter((c) => c.count > 0);
  const contactTotal = contacts.reduce((s, c) => s + c.count, 0);
  const none = (text: string) => <p className="muted small">{text}</p>;
  const period = formatDate(data.range.from) === formatDate(data.range.to) ? formatDate(data.range.from) : `${formatDate(data.range.from)} – ${formatDate(data.range.to)}`;

  return (
    <article className="card sheet">
      <header className="sheet-head">
        <div>
          <p className="muted">{company}</p>
          <p className="sheet-title">{t('summary.sheetTitle')}</p>
        </div>
        <p className="num sheet-period">{period}</p>
      </header>

      <div className="sheet-lead">
        <div className="sheet-revenue">
          <span className="muted">{t('summary.revenue')}</span>
          <strong className="num">{formatMoney(money.revenue)}</strong>
          <span className="small muted">
            {money.revenueChange === null ? (
              t('summary.noPrev')
            ) : (
              <>
                <Change value={money.revenueChange} /> {t('summary.vsPrev')}
              </>
            )}
          </span>
        </div>
        <dl className="sheet-facts">
          <div>
            <dt>{t('summary.sales')}</dt>
            <dd className="num">
              {formatNumber(money.sales)} <Change value={money.salesChange} />
            </dd>
          </div>
          <div>
            <dt>{t('summary.average')}</dt>
            <dd className="num">{formatMoney(money.average)}</dd>
          </div>
          <div>
            <dt>{t('summary.newClients')}</dt>
            <dd className="num">
              {formatNumber(base.newClients)} <Change value={base.newClientsChange} />
            </dd>
          </div>
          <div>
            <dt>{t('summary.lost')}</dt>
            <dd className="num">
              {formatNumber(base.lost)} <Change value={base.lostChange} goodWhenUp={false} />
            </dd>
          </div>
        </dl>
      </div>

      {money.sales > 0 && (
        <Section title={t('summary.daily')}>
          <ColumnChart data={data.trend as never} dataKey="revenue" label={t('summary.revenue')} height={200} />
        </Section>
      )}

      <Section half title={t('summary.payments')}>
        {money.payments.length ? (
          <RankBars rows={money.payments.map((p) => ({ label: p.cash ? t('payment.cash') : (p.method ?? t('summary.noPayment')), value: p.amount, sub: t('summary.pieces', { count: p.count }) }))} />
        ) : (
          none(t('summary.salesEmpty'))
        )}
      </Section>
      <Section half title={t('summary.products')}>
        {data.topProducts.length ? (
          <RankBars kind="count" rows={data.topProducts.slice(0, 5).map((p) => ({ label: p.product, value: p.count, sub: formatMoney(p.revenue) }))} />
        ) : (
          none(t('summary.salesEmpty'))
        )}
      </Section>
      <Section half title={t('summary.contacts')} aside={contactTotal ? t('summary.contactsTotal', { count: contactTotal }) : undefined}>
        {contactTotal ? (
          <ul className="sheet-outcomes">
            {contacts.map((c) => {
              const Icon = STATUS_ICON[c.status];
              return (
                <li key={c.status} className={`oc-${c.status}`}>
                  <Icon size={16} />
                  <span>{t(`outcome.${c.status}`)}</span>
                  <span className="num">{c.count}</span>
                  <span className="sheet-track">
                    <span style={{ width: `${Math.max(2, (c.count / contactTotal) * 100)}%` }} />
                  </span>
                </li>
              );
            })}
          </ul>
        ) : (
          none(t('summary.contactsEmpty'))
        )}
      </Section>
      <Section half title={t('summary.reasons')}>
        {base.lostReasons.length ? (
          <RankBars kind="count" rows={base.lostReasons.slice(0, 6).map((r) => ({ label: r.reason, value: r.count, color: 'var(--chart-5)' }))} />
        ) : (
          none(t('summary.reasonsEmpty'))
        )}
      </Section>

      <Section title={t('summary.sellers')}>
        <div className="table-wrap">
          <table className="sheet-table">
            <thead>
              <tr>
                {(['seller', 'contacts', 'newClients', 'sales', 'lost', 'revenue'] as const).map((c) => (
                  <th key={c}>{t(`summary.cols.${c}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {data.sellers.map((s) => (
                <tr key={s.id}>
                  <td>{s.name}</td>
                  <td>{s.contacts}</td>
                  <td>{s.newClients}</td>
                  <td>{s.sales}</td>
                  <td>{s.lost}</td>
                  <td>
                    <strong>{formatMoney(s.revenue)}</strong>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title={t('summary.cash')} aside={cash.income || cash.expense ? t('summary.cashLine', { income: formatMoney(cash.income), expense: formatMoney(cash.expense) }) : undefined}>
        {cash.shifts.length ? (
          <div className="table-wrap">
            <table className="sheet-table">
              <thead>
                <tr>
                  <th>{t('cash.cols.shift')}</th>
                  <th>{t('cash.cols.expected')}</th>
                  <th>{t('cash.cols.counted')}</th>
                  <th>{t('cash.cols.difference')}</th>
                </tr>
              </thead>
              <tbody>
                {cash.shifts.map((s) => (
                  <tr key={s.id}>
                    <td>
                      №{s.number}, {s.closedBy?.name ?? s.openedBy.name}
                      <div className="small muted">
                        {formatDateTime(s.closedAt)}
                        {s.closeNote && `. ${s.closeNote}`}
                      </div>
                    </td>
                    <td>{formatMoney(s.expectedCash)}</td>
                    <td>{formatMoney(s.countedCash)}</td>
                    <td className={s.difference < 0 ? 'text-danger' : undefined}>{s.difference > 0 ? `+${formatMoney(s.difference)}` : formatMoney(s.difference)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          none(t('summary.cashEmpty'))
        )}
      </Section>
    </article>
  );
}
