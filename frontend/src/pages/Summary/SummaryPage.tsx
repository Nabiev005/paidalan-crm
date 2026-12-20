import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Printer } from 'lucide-react';
import { reportsApi } from '../../services';
import { useAsync } from '../../hooks/useAsync';
import { useMenuPages } from '../../hooks/useMenu';
import { useReference } from '../../hooks/useReference';
import { PeriodPicker, rangeReady } from '../../components/PeriodPicker';
import { EmptyState } from '../../components/ui/EmptyState';
import { Skeleton } from '../../components/ui/Skeleton';
import { formatDate, formatNumber, onDark } from '../../utils/format';
import type { RangeParams, SummaryData } from '../../utils/types';
import './SummaryPage.css';
import { tn } from '../../i18n';

export default function SummaryPage() {
  const { t } = useTranslation();
  const { settings } = useReference();
  const label = useMenuPages().find((p) => p.key === 'summary')?.label;
  const [range, setRange] = useState<RangeParams>({ preset: 'month' });
  const { data, loading, error } = useAsync(() => (rangeReady(range) ? reportsApi.summary(range) : Promise.resolve(null)), [range.preset, range.from, range.to]);

  return (
    <div className="page">
      <div className="page-header no-print">
        <h1>{label ?? t('summary.title')}</h1>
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

/** Кадамдар боюнча эсеп: экранда да, кагазда да бирдей көрүнөт */
function Sheet({ data, company }: { data: SummaryData; company: string }) {
  const { t } = useTranslation();
  const from = formatDate(data.range.from);
  const to = formatDate(data.range.to);

  return (
    <article className="card sheet">
      <header className="sheet-head">
        <div>
          <p className="muted">{company}</p>
          <p className="sheet-title">{t('summary.sheetTitle')}</p>
        </div>
        <p className="num sheet-period">{from === to ? from : `${from} – ${to}`}</p>
      </header>

      <dl className="sheet-facts">
        {(['NEW', 'WORK', 'PROCESS', 'WON', 'LOST'] as const).map((k) => (
          <div key={k}>
            <dt>{t(`clients.kind.${k}`)}</dt>
            <dd className="num">{formatNumber(data.totals[k])}</dd>
          </div>
        ))}
      </dl>

      {data.pipelines.map((p) => {
        const max = Math.max(1, ...p.stages.map((s) => s.count));
        return (
          <section key={p.id} className="sheet-section">
            {data.pipelines.length > 1 && <h2>{tn(p.name)}</h2>}
            <table className="sheet-stages">
              <thead className="sr-only">
                <tr>
                  <th>{t('client.stage')}</th>
                  <th>{t('summary.clients')}</th>
                </tr>
              </thead>
              <tbody>
                {p.stages.map((s) => (
                  <tr key={s.id}>
                    <th scope="row">{tn(s.name)}</th>
                    <td className="sheet-bar" aria-hidden>
                      {s.count > 0 && <span style={{ width: `${Math.max(1, (s.count / max) * 100)}%`, background: onDark(s.color) }} />}
                    </td>
                    <td className="num">{formatNumber(s.count)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        );
      })}

      <p className="small muted">{t('summary.hint')}</p>
    </article>
  );
}
