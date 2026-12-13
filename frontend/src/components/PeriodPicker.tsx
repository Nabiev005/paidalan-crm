import { useTranslation } from 'react-i18next';
import { Chips } from './ui/Form';
import { todayKey } from '../utils/format';
import type { RangeParams, RangePreset } from '../utils/types';

const PRESETS: RangePreset[] = ['today', 'week', 'month', 'year', 'custom'];

/** Күндүк / апталык / айлык / жылдык же өз мөөнөтү */
export function PeriodPicker({ value, onChange, presets = PRESETS }: { value: RangeParams; onChange: (v: RangeParams) => void; presets?: RangePreset[] }) {
  const { t } = useTranslation();
  return (
    <div className="period-picker">
      <Chips
        value={value.preset}
        onChange={(preset) =>
          onChange(preset === 'custom' ? { preset, from: value.from ?? todayKey(-29), to: value.to ?? todayKey() } : { preset })
        }
        options={presets.map((p) => ({ value: p, label: t(`period.${p}`) }))}
      />
      {value.preset === 'custom' && (
        <>
          <input className="input" type="date" value={value.from ?? ''} max={value.to} onChange={(e) => onChange({ ...value, from: e.target.value })} aria-label={t('common.from')} />
          <span className="muted">—</span>
          <input className="input" type="date" value={value.to ?? ''} min={value.from} max={todayKey()} onChange={(e) => onChange({ ...value, to: e.target.value })} aria-label={t('common.to')} />
        </>
      )}
    </div>
  );
}

/** Сурам үчүн: custom толук эмес болсо — жөнөтпөйбүз */
export function rangeReady(r: RangeParams) {
  return r.preset !== 'custom' || (!!r.from && !!r.to && r.from <= r.to);
}
