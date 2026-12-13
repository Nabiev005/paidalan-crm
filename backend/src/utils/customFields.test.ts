import { describe, expect, it } from 'vitest';
import { coerceFieldValue, mergeFieldValues, type FieldDef } from './customFields';

const def = (over: Partial<FieldDef>): FieldDef => ({ id: 'f', label: 'Талаа', type: 'TEXT', options: [], required: false, isActive: true, ...over });

describe('coerceFieldValue', () => {
  it('TEXT кыркылат, бош болсо undefined', () => {
    expect(coerceFieldValue(def({}), '  MacBook  ')).toBe('MacBook');
    expect(coerceFieldValue(def({}), '   ')).toBeUndefined();
  });
  it('NUMBER үтүрдү жана боштукту кабыл алат', () => {
    expect(coerceFieldValue(def({ type: 'NUMBER' }), '1 234,5')).toBe(1234.5);
    expect(coerceFieldValue(def({ type: 'NUMBER' }), 'abc')).toBeNull();
  });
  it('MONEY бүтүн, терс эмес тыйын гана', () => {
    expect(coerceFieldValue(def({ type: 'MONEY' }), 5490000)).toBe(5490000);
    expect(coerceFieldValue(def({ type: 'MONEY' }), -1)).toBeNull();
    expect(coerceFieldValue(def({ type: 'MONEY' }), 10.5)).toBeNull();
  });
  it('SELECT тизмеден гана', () => {
    const d = def({ type: 'SELECT', options: ['Окуу', 'Иш'] });
    expect(coerceFieldValue(d, 'Окуу')).toBe('Окуу');
    expect(coerceFieldValue(d, 'Оюн')).toBeNull();
  });
  it('DATE чыныгы дата болушу керек', () => {
    expect(coerceFieldValue(def({ type: 'DATE' }), '2026-02-28')).toBe('2026-02-28');
    expect(coerceFieldValue(def({ type: 'DATE' }), '2026-02-30')).toBeNull();
    expect(coerceFieldValue(def({ type: 'DATE' }), '28.02.2026')).toBeNull();
  });
  it('CHECKBOX: false сакталбайт', () => {
    expect(coerceFieldValue(def({ type: 'CHECKBOX' }), true)).toBe(true);
    expect(coerceFieldValue(def({ type: 'CHECKBOX' }), false)).toBeUndefined();
    expect(coerceFieldValue(def({ type: 'CHECKBOX' }), 'ooba')).toBeNull();
  });
});

describe('mergeFieldValues', () => {
  const defs: FieldDef[] = [
    def({ id: 'budget', label: 'Бюджет', type: 'MONEY', required: true }),
    def({ id: 'model', label: 'Модель' }),
    def({ id: 'old', label: 'Эски', isActive: false }),
  ];

  it('милдеттүү талаа жок болсо — ката', () => {
    const r = mergeFieldValues(defs, { model: 'ThinkPad' });
    expect(r.issues).toEqual([{ fieldId: 'budget', label: 'Бюджет', code: 'field.required' }]);
  });

  it('белгисиз ачкычтар ташталат, өчүрүлгөн талаанын эски мааниси сакталат', () => {
    const r = mergeFieldValues(defs, { budget: 6000000, hacker: 'x', old: 'жаңы' }, { old: 'эски', gone: 1 });
    expect(r.issues).toEqual([]);
    expect(r.values).toEqual({ budget: 6000000, old: 'эски' });
  });

  it('бош маани мурункуну өчүрөт, бирок милдеттүү болсо ката берет', () => {
    const r = mergeFieldValues(defs, { model: '', budget: '' }, { model: 'Acer', budget: 100 });
    expect(r.values.model).toBeUndefined();
    expect(r.issues.map((i) => i.code)).toEqual(['field.required']);
  });

  it('туура эмес маани — field.invalid, required кайталанбайт', () => {
    const r = mergeFieldValues(defs, { budget: -5 });
    expect(r.issues).toEqual([{ fieldId: 'budget', label: 'Бюджет', code: 'field.invalid' }]);
  });
});
