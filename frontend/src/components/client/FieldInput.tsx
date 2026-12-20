import { useTranslation } from 'react-i18next';
import { MoneyInput } from '../ui/Form';
import { formatDate, formatMoney, formatNumber, parseSom, toSomInput } from '../../utils/format';
import type { CustomField } from '../../utils/types';
import { tn } from '../../i18n';

export type FieldDraft = Record<string, string | boolean>;

/** Сервердеги маанилерди (тыйын, сан) формадагы сапка айлантат */
export function toDraft(fields: CustomField[], values: Record<string, unknown>): FieldDraft {
  const draft: FieldDraft = {};
  for (const f of fields) {
    const v = values[f.id];
    if (v === undefined || v === null) continue;
    draft[f.id] = f.type === 'CHECKBOX' ? v === true : f.type === 'MONEY' ? toSomInput(Number(v)) : String(v);
  }
  return draft;
}

/** Формадагы маанилерди серверге жөнөтүү үчүн (бош — "" — өчүрүү дегенди билдирет) */
export function fromDraft(fields: CustomField[], draft: FieldDraft): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of fields) {
    const v = draft[f.id];
    if (v === undefined) continue;
    if (f.type === 'CHECKBOX') out[f.id] = v === true;
    else if (f.type === 'MONEY') out[f.id] = v === '' ? '' : parseSom(String(v));
    else out[f.id] = v;
  }
  return out;
}

export function FieldInput({ field, value, onChange }: { field: CustomField; value: string | boolean | undefined; onChange: (v: string | boolean) => void }) {
  const { t } = useTranslation();
  const str = typeof value === 'string' ? value : '';
  switch (field.type) {
    case 'TEXTAREA':
      return <textarea className="textarea" rows={3} value={str} onChange={(e) => onChange(e.target.value)} />;
    case 'NUMBER':
      return <input className="input num" inputMode="decimal" value={str} onChange={(e) => onChange(e.target.value)} />;
    case 'MONEY':
      return <MoneyInput value={str} onChange={onChange} />;
    case 'DATE':
      return <input className="input" type="date" value={str} onChange={(e) => onChange(e.target.value)} />;
    case 'SELECT':
      return (
        <select className="select" value={str} onChange={(e) => onChange(e.target.value)}>
          <option value="">{t('common.select')}</option>
          {field.options.map((o) => (
            <option key={o} value={o}>
              {tn(o)}
            </option>
          ))}
        </select>
      );
    case 'CHECKBOX':
      return (
        <span className="checkbox" style={{ height: 44 }}>
          <input type="checkbox" checked={value === true} onChange={(e) => onChange(e.target.checked)} />
          <span>{t('common.yes')}</span>
        </span>
      );
    default:
      return <input className="input" value={str} onChange={(e) => onChange(e.target.value)} />;
  }
}

/** Карточкада жана тизмеде маанини көрсөтүү */
export function formatFieldValue(field: CustomField, value: unknown, yes: string): string {
  if (value === undefined || value === null || value === '') return '—';
  switch (field.type) {
    case 'MONEY':
      return formatMoney(Number(value));
    case 'NUMBER':
      return formatNumber(Number(value));
    case 'DATE':
      return formatDate(`${value}T00:00:00+06:00`);
    case 'CHECKBOX':
      return value === true ? yes : '—';
    case 'SELECT':
      return tn(String(value));
    default:
      return String(value);
  }
}
