import { describe, expect, it } from 'vitest';
import { normalizePhone, phone } from './common';

describe('normalizePhone', () => {
  it('Кыргызстан', () => {
    expect(normalizePhone('+996 (700) 12-34-56')).toBe('+996700123456');
    expect(normalizePhone('0700123456')).toBe('+996700123456');
    expect(normalizePhone('996700123456')).toBe('+996700123456');
  });
  it('Россия жана Казакстан', () => {
    expect(normalizePhone('+7 912 345-67-89')).toBe('+79123456789');
    expect(normalizePhone('87012345678')).toBe('+77012345678');
    expect(normalizePhone('77012345678')).toBe('+77012345678');
  });
  it('туура эмес номер', () => {
    for (const v of ['', '+99670012345', '+7912345678', '12345', '+380501234567']) expect(normalizePhone(v)).toBeNull();
    expect(phone.safeParse('+7912').success).toBe(false);
    expect(phone.parse(' 0700 123 456 ')).toBe('+996700123456');
  });
});
