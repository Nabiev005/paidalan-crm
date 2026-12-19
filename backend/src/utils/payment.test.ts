import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { isCash, shiftTotals } from './payment';

describe('isCash', () => {
  it('frontend котормолорундагы накталайды эки тилде тең тааныйт', () => {
    for (const lang of ['ky', 'ru']) {
      const dict = JSON.parse(readFileSync(join(__dirname, `../../../frontend/src/i18n/locales/${lang}.json`), 'utf8'));
      expect(isCash(dict.payment.cash)).toBe(true);
      for (const other of ['card', 'qr', 'transfer', 'credit']) expect(isCash(dict.payment[other])).toBe(false);
    }
  });
  it('бош төлөм түрү накталай эмес', () => {
    expect(isCash(null)).toBe(false);
    expect(isCash('')).toBe(false);
  });
});

describe('shiftTotals', () => {
  it('накталай гана кассага кошулат', () => {
    const t = shiftTotals(
      1000,
      [
        { amount: 5000, paymentMethod: 'Накталай' },
        { amount: 7000, paymentMethod: 'Карта' },
        { amount: 300, paymentMethod: null },
      ],
      [
        { kind: 'INCOME', amount: 200 },
        { kind: 'EXPENSE', amount: 1500 },
      ],
    );
    expect(t).toEqual({ sales: 3, salesAmount: 12300, cashSales: 5000, nonCashSales: 7000, unknownSales: 300, income: 200, expense: 1500, expected: 4700 });
  });
});
