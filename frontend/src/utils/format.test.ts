import { describe, expect, it } from 'vitest';
import { formatDate, formatDateTime, formatKey, formatMoney, fromDateTimeInput, onDark, parseSom, tint, toDateTimeInput } from './format';

const nb = (s: string) => s.replace(/ /g, ' ');

describe('format', () => {
  it('акча «31 900 сом» форматында', () => {
    expect(nb(formatMoney(3190000))).toBe('31 900 сом');
    expect(nb(formatMoney(3190050))).toBe('31 900,50 сом');
    expect(nb(formatMoney(0))).toBe('0 сом');
  });
  it('сомду тыйынга айлантат', () => {
    expect(parseSom('31 900')).toBe(3190000);
    expect(parseSom('99,5')).toBe(9950);
    expect(parseSom('')).toBe(0);
    expect(Number.isNaN(parseSom('abc'))).toBe(true);
  });
  it('дата «12.12.2026» форматында (Бишкек убактысы)', () => {
    expect(formatDate('2026-12-11T19:30:00Z')).toBe('12.12.2026');
    expect(formatDateTime('2026-12-12T08:05:00Z')).toBe('12.12.2026 14:05');
  });
});

describe('CRM жардамчылары', () => {
  it('datetime-local Бишкек убактысы менен', () => {
    expect(fromDateTimeInput('2026-12-12T14:30')).toBe('2026-12-12T08:30:00.000Z');
    expect(toDateTimeInput('2026-12-12T08:30:00.000Z')).toBe('2026-12-12T14:30');
  });
  it('саат ачкычы', () => {
    expect(formatKey('09', [])).toBe('09:00');
  });
  it('tint', () => {
    expect(tint('#5170FF', 0.5)).toBe('rgba(81, 112, 255, 0.5)');
    expect(tint('bad')).toBe('var(--color-brand-soft)');
  });
});

describe('onDark', () => {
  it('өтө караңгы түстү гана караңгы режим үчүн ачыгыраак кылат', () => {
    expect(onDark('#141A33')).toBe('color-mix(in srgb, #141A33, #c5cbe6 var(--dark-lift))');
    expect(onDark('#5170FF')).toBe('#5170FF');
    expect(onDark('red')).toBe('red');
  });
});
