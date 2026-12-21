import { describe, expect, it } from 'vitest';
import { formatLocal, joinPhone, splitPhone } from './phone';

describe('phone', () => {
  it('терилген номер тандалган өлкөдө калат', () => {
    expect(splitPhone('700 123 456')).toEqual({ country: 'KG', local: '700123456' });
    expect(splitPhone('912 345 67 89', 'RU')).toEqual({ country: 'RU', local: '9123456789' });
    expect(splitPhone('7012345678999', 'KZ')).toEqual({ country: 'KZ', local: '7012345678' });
    expect(splitPhone('7001234567890')).toEqual({ country: 'KG', local: '700123456' });
  });
  it('толук номер чапталса, өлкө өзү тандалат', () => {
    expect(splitPhone('+996 (700) 12-34-56', 'RU')).toEqual({ country: 'KG', local: '700123456' });
    expect(splitPhone('0700123456')).toEqual({ country: 'KG', local: '700123456' });
    expect(splitPhone('0555 12 34 56', 'KZ')).toEqual({ country: 'KG', local: '555123456' });
    expect(splitPhone('+7 912 345-67-89')).toEqual({ country: 'RU', local: '9123456789' });
    expect(splitPhone('8 701 234 56 78')).toEqual({ country: 'KZ', local: '7012345678' });
    expect(splitPhone('+77012345678')).toEqual({ country: 'KZ', local: '7012345678' });
  });
  it('сакталган номерден өлкө табылат', () => {
    expect(splitPhone('+996700123456')).toEqual({ country: 'KG', local: '700123456' });
    expect(splitPhone('+79123456789')).toEqual({ country: 'RU', local: '9123456789' });
    expect(splitPhone('')).toEqual({ country: 'KG', local: '' });
  });
  it('толук номер жана көрүнүшү', () => {
    expect(joinPhone('KG', '700123456')).toBe('+996700123456');
    expect(joinPhone('KZ', '7012345678')).toBe('+77012345678');
    expect(joinPhone('RU', '')).toBe('');
    expect(formatLocal('KG', '7001234')).toBe('700 123 4');
    expect(formatLocal('RU', '9123456789')).toBe('912 345 67 89');
  });
});
