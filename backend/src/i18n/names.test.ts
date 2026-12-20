import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { translateName } from './names';

const front = (p: string) => readFileSync(join(__dirname, '../../../frontend/src/i18n', p), 'utf8');

describe('translateName', () => {
  it('даяр аттарды эки багытка тең которот, белгисиз атты өзгөртпөйт', () => {
    expect(translateName('ru', 'Жаңы кардар')).toBe('Новый клиент');
    expect(translateName('ky', 'Новый клиент')).toBe('Жаңы кардар');
    expect(translateName('ky', 'Жаңы кардар')).toBe('Жаңы кардар');
    expect(translateName('ru', 'Instagram')).toBe('Instagram');
  });
  it('frontend көчүрмөсү бирдей', () => {
    expect(front('names.ts')).toBe(readFileSync(join(__dirname, 'names.ts'), 'utf8'));
  });
  it('текст катары сакталган төлөм түрлөрү жана себептер толук камтылган', () => {
    const ky = JSON.parse(front('locales/ky.json'));
    const ru = JSON.parse(front('locales/ru.json'));
    for (const group of ['payment', 'lostReason']) {
      for (const k of Object.keys(ky[group])) {
        expect(translateName('ru', ky[group][k])).toBe(ru[group][k]);
        expect(translateName('ky', ru[group][k])).toBe(ky[group][k]);
      }
    }
  });
});
