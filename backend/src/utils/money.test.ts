import { describe, expect, it } from 'vitest';
import { allocateProportionally, formatMoney, percentOf, percentOfFloor, splitEvenly, toSom, toTyiyn } from './money';

describe('money', () => {
  it('сомду тыйынга айлантат', () => {
    expect(toTyiyn(31900)).toBe(3190000);
    expect(toTyiyn('31 900')).toBe(3190000);
    expect(toTyiyn('99,99')).toBe(9999);
    expect(toTyiyn(0.1 + 0.2)).toBe(30); // калкыма чекиттин катасы жок
  });

  it('туура эмес маанини четке кагат', () => {
    expect(() => toTyiyn('abc')).toThrow();
  });

  it('тыйынды сомго айлантат', () => {
    expect(toSom(3190000)).toBe(31900);
  });

  it('«31 900 сом» форматында көрсөтөт', () => {
    expect(formatMoney(3190000)).toBe('31 900 сом');
    expect(formatMoney(3190050)).toBe('31 900,50 сом');
    expect(formatMoney(0)).toBe('0 сом');
    expect(formatMoney(-150000)).toBe('-1 500 сом');
    expect(formatMoney(123456789900)).toBe('1 234 567 899 сом');
  });

  it('пайызды эсептейт', () => {
    expect(percentOf(3190000, 10)).toBe(319000);
    expect(percentOf(333, 50)).toBe(167); // тегеректөө
    expect(percentOfFloor(333, 50)).toBe(166);
  });

  it('сумманы бирдей бөлөт, калдык акыркыга кошулат', () => {
    expect(splitEvenly(10000, 3)).toEqual([3333, 3333, 3334]);
    expect(splitEvenly(10000, 1)).toEqual([10000]);
    const parts = splitEvenly(4790000, 12);
    expect(parts.reduce((a, b) => a + b, 0)).toBe(4790000);
  });

  it('пропорционалдуу бөлүштүрүү тыйынга чейин так', () => {
    const r = allocateProportionally(1000, [1, 1, 1]);
    expect(r.reduce((a, b) => a + b, 0)).toBe(1000);
    expect(allocateProportionally(100, [3, 1])).toEqual([75, 25]);
    expect(allocateProportionally(100, [0, 0])).toEqual([0, 0]);
  });
});
