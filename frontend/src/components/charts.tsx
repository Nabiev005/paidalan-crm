import { useTranslation } from 'react-i18next';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { formatKey, formatMoney, formatNumber, onDark } from '../utils/format';
import i18n from '../i18n';

const AXIS = { fontSize: 12, fill: 'var(--color-text-secondary)' };

/** Огдогу кыскартылган сом: 1 250 000 → 1,3 млн */
export function shortSom(tyiyn: number): string {
  const som = tyiyn / 100;
  if (Math.abs(som) >= 1_000_000) return `${(som / 1_000_000).toFixed(1).replace('.', ',')}\u00a0${i18n.t('common.million')}`;
  if (Math.abs(som) >= 1000) return `${Math.round(som / 1000)}\u00a0${i18n.t('common.thousand')}`;
  return String(Math.round(som));
}

function ChartTooltip({ active, payload, label, labels, kind }: TooltipProps<number, string> & { labels: Record<string, string>; kind: Record<string, 'money' | 'count'> }) {
  const { t } = useTranslation();
  if (!active || !payload?.length) return null;
  return (
    <div className="card" style={{ padding: '10px 12px', boxShadow: 'var(--shadow-pop)', fontSize: 13 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>{formatKey(String(label), t('months', { returnObjects: true }) as string[])}</div>
      {payload.map((p) => (
        <div key={String(p.dataKey)} className="row" style={{ gap: 8 }}>
          <span style={{ width: 8, height: 8, borderRadius: 2, background: p.color }} />
          <span className="muted">{labels[String(p.dataKey)]}</span>
          <span className="num" style={{ marginLeft: 'auto', fontWeight: 500 }}>
            {kind[String(p.dataKey)] === 'money' ? formatMoney(Number(p.value)) : formatNumber(Number(p.value))}
          </span>
        </div>
      ))}
    </div>
  );
}

/** Огдун бөлүктөрү бирдей болсун: 318 миң → 400 миң */
export function roundUp(max: number): number {
  const step = 10 ** Math.floor(Math.log10(max));
  const factor = [1, 2, 4, 8, 10].find((f) => f * step >= max) ?? 10;
  return factor * step;
}

/** Маалымат жок же аз болсо да ок кайталанган сандарсыз чыксын (0, 0, 0 же 1, 1 эмес) */
const yDomain = (kind: 'money' | 'count') => [0, (max: number) => roundUp(Math.max(max, kind === 'money' ? 100_000_00 : 4))] as [number, (m: number) => number];

/** Убакыт боюнча бир көрсөткүч (киреше) — аянттуу сызык */
export function TrendChart({ data, dataKey, label, height = 280, kind = 'money' }: { data: Record<string, unknown>[]; dataKey: string; label: string; height?: number; kind?: 'money' | 'count' }) {
  const { t } = useTranslation();
  const months = t('months', { returnObjects: true }) as string[];
  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id={`fill-${dataKey}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--color-brand)" stopOpacity={0.22} />
            <stop offset="100%" stopColor="var(--color-brand)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis dataKey="key" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(k) => formatKey(String(k), months)} minTickGap={16} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={64} allowDecimals={false} domain={yDomain(kind)} tickFormatter={(v) => (kind === 'money' ? shortSom(Number(v)) : formatNumber(Number(v)))} />
        <Tooltip content={<ChartTooltip labels={{ [dataKey]: label }} kind={{ [dataKey]: kind }} />} cursor={{ stroke: 'var(--color-text-muted)', strokeDasharray: '3 3' }} />
        <Area type="monotone" dataKey={dataKey} stroke="var(--color-brand)" strokeWidth={2} fill={`url(#fill-${dataKey})`} activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--color-card)' }} />
      </AreaChart>
    </ResponsiveContainer>
  );
}


/** Мезгилдер боюнча тилкелер (бир серия) */
export function ColumnChart({ data, dataKey, label, height = 280, kind = 'money', color = 'var(--color-brand)' }: { data: Record<string, unknown>[]; dataKey: string; label: string; height?: number; kind?: 'money' | 'count'; color?: string }) {
  const { t } = useTranslation();
  const months = t('months', { returnObjects: true }) as string[];
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }} barCategoryGap={2}>
        <CartesianGrid vertical={false} stroke="var(--color-border)" />
        <XAxis dataKey="key" tick={AXIS} tickLine={false} axisLine={false} tickFormatter={(k) => formatKey(String(k), months)} minTickGap={16} />
        <YAxis tick={AXIS} tickLine={false} axisLine={false} width={64} allowDecimals={false} domain={yDomain(kind)} tickFormatter={(v) => (kind === 'money' ? shortSom(Number(v)) : formatNumber(Number(v)))} />
        <Tooltip content={<ChartTooltip labels={{ [dataKey]: label }} kind={{ [dataKey]: kind }} />} cursor={{ fill: 'var(--color-brand-soft)' }} />
        <Bar dataKey={dataKey} fill={color} radius={[4, 4, 0, 0]} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}

/** Категорияларды салыштыруу — горизонталдуу тилкелер (HTML, ар бир сапта аты жана мааниси) */
export function RankBars({ rows, kind = 'money' }: { rows: { label: string; value: number; sub?: string; color?: string }[]; kind?: 'money' | 'count' }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const fmt = (v: number) => (kind === 'money' ? formatMoney(v) : formatNumber(v));
  return (
    <ul className="list-plain stack-sm">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${fmt(r.value)}`}>
          <div className="row-between small" style={{ marginBottom: 4, gap: 8 }}>
            <span className="ellipsis">{r.label}</span>
            <span className="num" style={{ fontWeight: 500, whiteSpace: 'nowrap' }}>
              {fmt(r.value)}
              {r.sub && <span className="muted"> · {r.sub}</span>}
            </span>
          </div>
          <div className="progress" style={{ height: 10 }}>
            <span style={{ width: `${Math.max(2, (r.value / max) * 100)}%`, ...(r.color ? { background: onDark(r.color) } : {}) }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
