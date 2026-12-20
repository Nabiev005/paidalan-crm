import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ky from './locales/ky.json';
import ru from './locales/ru.json';
import { translateName } from './names';

export type Lang = 'ky' | 'ru';
const STORAGE_KEY = 'pd_lang';

const saved = (typeof localStorage !== 'undefined' && localStorage.getItem(STORAGE_KEY)) as Lang | null;

i18n.use(initReactI18next).init({
  resources: { ky: { translation: ky }, ru: { translation: ru } },
  lng: saved === 'ru' ? 'ru' : 'ky',
  fallbackLng: 'ky',
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Базадагы даяр аттарды (кадам, булак, талаа, себеп...) учурдагы тилде көрсөтөт. Формадагы маанини которбойт */
export function tn(name: string): string {
  return translateName(i18n.language, name);
}

export function setLanguage(lang: Lang) {
  i18n.changeLanguage(lang);
  localStorage.setItem(STORAGE_KEY, lang);
  document.documentElement.lang = lang;
}

if (typeof document !== 'undefined') document.documentElement.lang = i18n.language;

export default i18n;
