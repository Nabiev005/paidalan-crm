import type { ReactNode } from 'react';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { Skeleton } from './Skeleton';

interface Props {
  label: string;
  value: ReactNode;
  icon: ReactNode;
  tone?: 'brand' | 'success' | 'warning' | 'danger';
  change?: number | null;
  changeLabel?: string;
  hint?: ReactNode;
  loading?: boolean;
}

export function KpiCard({ label, value, icon, tone = 'brand', change, changeLabel, hint, loading }: Props) {
  return (
    <div className="card kpi">
      <div className="kpi-top">
        <span className="kpi-label">{label}</span>
        <span className={`kpi-icon tone-${tone}`}>{icon}</span>
      </div>
      {loading ? <Skeleton height={30} width="60%" /> : <div className="kpi-value">{value}</div>}
      {change !== undefined && !loading && (
        <div className="kpi-change">
          {change === null ? (
            <span>—</span>
          ) : (
            <span className={change >= 0 ? 'up' : 'down'} style={{ display: 'inline-flex', alignItems: 'center', gap: 2 }}>
              {change >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
              {change > 0 ? '+' : ''}
              {change}%
            </span>
          )}
          {changeLabel && <span>{changeLabel}</span>}
        </div>
      )}
      {hint && !loading && <div className="kpi-change">{hint}</div>}
    </div>
  );
}
