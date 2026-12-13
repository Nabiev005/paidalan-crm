/**
 * Админ кошкон кошумча талаалардын маанилерин текшерүү жана тазалоо.
 * Маанилер Client.fields ичинде { [fieldId]: value } түрүндө сакталат,
 * ошондуктан талаанын атын өзгөртсө да маалымат жоголбойт.
 */
import type { FieldType } from '@prisma/client';

export interface FieldDef {
  id: string;
  label: string;
  type: FieldType;
  options: string[];
  required: boolean;
  isActive: boolean;
}

export type FieldValue = string | number | boolean;
export type FieldValues = Record<string, FieldValue>;

export interface FieldIssue {
  fieldId: string;
  label: string;
  code: 'field.required' | 'field.invalid';
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_TEXT = 2000;
const MAX_MONEY = 100_000_000_00;

/** Бир маанини түрүнө жараша тазалайт. undefined — бош (сакталбайт), null — туура эмес. */
export function coerceFieldValue(def: FieldDef, raw: unknown): FieldValue | undefined | null {
  if (raw === undefined || raw === null || raw === '') return undefined;
  switch (def.type) {
    case 'TEXT':
    case 'TEXTAREA': {
      if (typeof raw !== 'string' && typeof raw !== 'number') return null;
      const v = String(raw).trim();
      if (!v) return undefined;
      return v.length > MAX_TEXT ? null : v;
    }
    case 'NUMBER': {
      const n = typeof raw === 'number' ? raw : Number(String(raw).replace(',', '.').replace(/\s/g, ''));
      return Number.isFinite(n) ? n : null;
    }
    case 'MONEY': {
      // frontend тыйын менен жөнөтөт
      const n = typeof raw === 'number' ? raw : Number(raw);
      return Number.isInteger(n) && n >= 0 && n <= MAX_MONEY ? n : null;
    }
    case 'SELECT': {
      const v = String(raw).trim();
      return def.options.includes(v) ? v : null;
    }
    case 'DATE': {
      const v = String(raw).trim();
      if (!DATE_RE.test(v)) return null;
      const d = new Date(`${v}T00:00:00Z`);
      return Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v ? null : v;
    }
    case 'CHECKBOX': {
      if (typeof raw === 'boolean') return raw ? true : undefined;
      if (raw === 'true' || raw === 1 || raw === '1') return true;
      if (raw === 'false' || raw === 0 || raw === '0') return undefined;
      return null;
    }
    default:
      return null;
  }
}

/**
 * Келген маанилерди мурунку маанилер менен бириктирип текшерет.
 * - белгисиз ачкычтар ташталат;
 * - өчүрүлгөн (isActive=false) талаалардын мурунку маанилери тийбей калат;
 * - милдеттүү талаалар бириктирилгенден кийинки натыйжада текшерилет.
 */
export function mergeFieldValues(
  defs: FieldDef[],
  input: Record<string, unknown>,
  existing: Record<string, unknown> = {},
): { values: FieldValues; issues: FieldIssue[] } {
  const byId = new Map(defs.map((d) => [d.id, d]));
  const values: FieldValues = {};
  const issues: FieldIssue[] = [];

  // мурунку маанилерден белгилүү талаалардыкын гана калтырабыз
  for (const [key, val] of Object.entries(existing)) {
    if (byId.has(key) && (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean')) values[key] = val;
  }

  for (const [key, raw] of Object.entries(input)) {
    const def = byId.get(key);
    if (!def || !def.isActive) continue;
    const v = coerceFieldValue(def, raw);
    if (v === null) issues.push({ fieldId: def.id, label: def.label, code: 'field.invalid' });
    else if (v === undefined) delete values[key];
    else values[key] = v;
  }

  for (const def of defs) {
    if (def.isActive && def.required && values[def.id] === undefined && !issues.some((i) => i.fieldId === def.id)) {
      issues.push({ fieldId: def.id, label: def.label, code: 'field.required' });
    }
  }

  return { values, issues };
}
