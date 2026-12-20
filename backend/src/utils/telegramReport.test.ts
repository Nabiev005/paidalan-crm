import { describe, expect, it } from 'vitest';
import { formatDailyReport, type DailyReport } from './telegramReport';

const base: DailyReport = {
  company: 'A & B',
  date: new Date('2026-12-20T15:05:00Z'),
  newClients: 12,
  sales: 4,
  amount: 18_600_000,
  cash: 12_000_000,
  nonCash: 6_600_000,
  unknown: 0,
  lost: 2,
  states: { NEW: 5, WORK: 8, PROCESS: 21 },
  managers: [
    { name: 'Айзада <1>', sales: 3, amount: 15_000_000, minutes: 545, open: false, openSince: null },
    { name: 'Нурбек', sales: 1, amount: 3_600_000, minutes: 60, open: true, openSince: null },
    { name: 'Азамат', sales: 0, amount: 0, minutes: null, open: false, openSince: null },
    { name: 'Бакыт', sales: 0, amount: 0, minutes: null, open: true, openSince: new Date('2026-12-19T04:00:00Z') },
  ],
};

describe('formatDailyReport', () => {
  it('кыргызча толук билдирүү', () => {
    const text = formatDailyReport('ky', base);
    expect(text).toContain('<b>A &amp; B, 20.12.2026</b>');
    expect(text).toContain('Сатылды: <b>4</b> (186 000 сом)');
    expect(text).toContain('• Айзада &lt;1&gt;: сатуу 3 (150 000 сом), иштеди 9 саат 5 мүн');
    expect(text).toContain('• Нурбек: сатуу 1 (36 000 сом), иштеди 1 саат 0 мүн, ⚠️ сменасын жапкан жок');
    expect(text).toContain('• Азамат: сатуу 0, смена ачкан жок');
    expect(text).toContain('ачылган күнү 19.12.2026');
    expect(text).not.toContain('Төлөм түрү жазылган эмес');
  });
  it('орусча жана төлөм түрү жазылбаган сатуу', () => {
    const text = formatDailyReport('ru', { ...base, unknown: 100_000 });
    expect(text).toContain('Способ оплаты не указан: 1 000 сом');
    expect(text).toContain('Необработан: 5');
    expect(text).not.toMatch(/[үөң]/);
  });
});
